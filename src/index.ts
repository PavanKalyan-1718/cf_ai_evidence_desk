import { DurableObject } from "cloudflare:workers";
import {
  assess,
  parseEvidence,
  validateDraft,
  modelMessages,
  type Evidence,
  type Draft,
} from "./domain";
interface Env {
  CASES: DurableObjectNamespace;
  AI: Ai;
  ASSETS: Fetcher;
  APP_TOKEN: string;
  MODEL: string;
}
type Job = {
  key: string;
  question: string;
  status: "pending" | "running" | "done" | "failed";
  attempts: number;
  draft?: Draft;
  error?: string;
  createdAt: string;
};
type State = {
  evidence: Evidence;
  createdAt: string;
  expiresAt: number;
  jobs: Job[];
  audit: { at: string; event: string }[];
};
const json = (value: unknown, status = 200) =>
  Response.json(value, {
    status,
    headers: {
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
async function body(request: Request) {
  if (!request.headers.get("Content-Type")?.startsWith("application/json"))
    throw Error("JSON required");
  const reader = request.body?.getReader();
  if (!reader) throw Error("Body required");
  let size = 0;
  const chunks: Uint8Array[] = [];
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > 48000) {
      await reader.cancel();
      throw Error("Body exceeds 48 KB");
    }
    chunks.push(value);
  }
  const data = new Uint8Array(size);
  let at = 0;
  for (const c of chunks) {
    data.set(c, at);
    at += c.length;
  }
  return JSON.parse(new TextDecoder().decode(data));
}
export class EvidenceCase extends DurableObject<Env> {
  async fetch(request: Request) {
    const path = new URL(request.url).pathname;
    let state = await this.ctx.storage.get<State>("state");
    if (state && state.expiresAt <= Date.now()) {
      await this.ctx.storage.deleteAll();
      state = undefined;
    }
    if (request.method === "GET")
      return state
        ? json({ ...state, findings: assess(state.evidence, Date.now()) })
        : json({ error: "Case not found or expired" }, 404);
    if (request.method !== "POST")
      return json({ error: "Method not allowed" }, 405);
    try {
      const input = await body(request);
      if (path.endsWith("/evidence")) {
        if (state)
          return json(
            {
              error: "Evidence is immutable. Create a new case for revisions.",
            },
            409,
          );
        const evidence = parseEvidence(input);
        const now = new Date().toISOString();
        state = {
          evidence,
          createdAt: now,
          expiresAt: Date.now() + 86400000,
          jobs: [],
          audit: [
            { at: now, event: "Evidence accepted; 24-hour retention started" },
          ],
        };
        await this.ctx.storage.put("state", state);
        await this.ctx.storage.setAlarm(state.expiresAt);
        return json({ created: true }, 201);
      }
      if (!state) return json({ error: "Create evidence first" }, 404);
      if (!path.endsWith("/chat")) return json({ error: "Not found" }, 404);
      if (
        typeof input.key !== "string" ||
        !/^[A-Za-z0-9-]{8,80}$/.test(input.key) ||
        typeof input.question !== "string" ||
        !input.question.trim() ||
        input.question.length > 1000
      )
        throw Error(
          "Provide a request key and a question of 1–1000 characters",
        );
      const previous = state.jobs.find((j) => j.key === input.key);
      if (previous)
        return previous.question === input.question
          ? json(previous)
          : json({ error: "Request key conflict" }, 409);
      if (state.jobs.length >= 10)
        return json(
          { error: "Case limit: 10 requests. Create a new case." },
          429,
        );
      if (
        state.jobs.some((j) => j.status === "pending" || j.status === "running")
      )
        return json({ error: "Wait for the current request to finish" }, 409);
      const job: Job = {
        key: input.key,
        question: input.question,
        status: "pending",
        attempts: 0,
        createdAt: new Date().toISOString(),
      };
      state.jobs.push(job);
      state.audit.push({ at: job.createdAt, event: "Draft queued" });
      await this.ctx.storage.put("state", state);
      await this.ctx.storage.setAlarm(Date.now() + 100);
      return json(job, 202);
    } catch {
      return json(
        {
          error: "Invalid input. Check the evidence schema and request limits.",
        },
        400,
      );
    }
  }
  async alarm() {
    const state = await this.ctx.storage.get<State>("state");
    if (!state) return;
    if (state.expiresAt <= Date.now()) {
      await this.ctx.storage.deleteAll();
      return;
    }
    const job = state.jobs.find(
      (j) => j.status === "pending" || j.status === "running",
    );
    if (!job) {
      await this.ctx.storage.setAlarm(state.expiresAt);
      return;
    }
    if (job.attempts >= 3) {
      job.status = "failed";
      job.error = "Retry budget exhausted. Human review required.";
      await this.ctx.storage.put("state", state);
      await this.ctx.storage.setAlarm(state.expiresAt);
      return;
    }
    job.status = "running";
    job.attempts++;
    await this.ctx.storage.put("state", state);
    // A pre-scheduled watchdog recovers work if the object is evicted mid-inference.
    await this.ctx.storage.setAlarm(Date.now() + 90000);
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const result = await Promise.race([
        this.env.AI.run(
          this.env.MODEL as Parameters<Ai["run"]>[0],
          {
            messages: modelMessages(
              state.evidence,
              job.question,
              assess(state.evidence, Date.now()),
            ),
            max_tokens: 1200,
          } as never,
        ),
        new Promise<never>((_, reject) => {
          timer = setTimeout(() => reject(Error("Model timeout")), 25000);
        }),
      ]);
      const raw = (result as { response?: unknown }).response;
      if (typeof raw !== "string") throw Error("Missing model response");
      job.draft = validateDraft(JSON.parse(raw), state.evidence);
      job.status = "done";
      delete job.error;
    } catch {
      job.status = job.attempts >= 3 ? "failed" : "pending";
      job.error =
        "Model unavailable or output failed citation validation. No conclusion generated.";
    } finally {
      if (timer) clearTimeout(timer);
    }
    state.audit.push({
      at: new Date().toISOString(),
      event: `Draft ${job.status}; attempt ${job.attempts}`,
    });
    await this.ctx.storage.put("state", state);
    await this.ctx.storage.setAlarm(
      job.status === "pending"
        ? Date.now() + 1000 * 2 ** job.attempts
        : state.expiresAt,
    );
  }
}
export default {
  async fetch(request: Request, env: Env) {
    const url = new URL(request.url);
    if (url.pathname === "/health")
      return json({ ok: true, service: "evidence-desk" });
    if (!url.pathname.startsWith("/api/")) {
      const response = await env.ASSETS.fetch(request);
      const headers = new Headers(response.headers);
      headers.set(
        "Content-Security-Policy",
        "default-src 'self'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
      );
      headers.set("Referrer-Policy", "no-referrer");
      headers.set("X-Content-Type-Options", "nosniff");
      return new Response(response.body, { status: response.status, headers });
    }
    if (!env.APP_TOKEN || env.APP_TOKEN.length < 24)
      return json({ error: "Server token not configured" }, 503);
    if (request.headers.get("Authorization") !== `Bearer ${env.APP_TOKEN}`)
      return json({ error: "Unauthorized" }, 401);
    const origin = request.headers.get("Origin");
    if (origin && origin !== url.origin)
      return json({ error: "Cross-origin requests rejected" }, 403);
    const match = url.pathname.match(
      /^\/api\/cases\/([a-f0-9-]{36})(?:\/(evidence|chat))?$/,
    );
    if (!match) return json({ error: "Not found" }, 404);
    const id = env.CASES.idFromName(match[1]);
    return env.CASES.get(id).fetch(request);
  },
} satisfies ExportedHandler<Env>;
