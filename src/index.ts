import { DurableObject } from "cloudflare:workers";
import {
  assess,
  parseEvidence,
  validateDraft,
  parseModelOutput,
  modelMessages,
  modelSchema,
  InputError,
  ModelError,
  type ErrorCode,
  type Evidence,
  type Draft,
  type Finding,
  type Turn,
} from "./domain";
interface Env {
  CASES: DurableObjectNamespace;
  GATE: DurableObjectNamespace;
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
  errorCode?: ErrorCode;
  createdAt: string;
  draftedAt?: string;
  draftFindings?: Finding[];
};
type State = {
  evidence: Evidence;
  createdAt: string;
  expiresAt: number;
  jobs: Job[];
  audit: { at: string; event: string; code?: ErrorCode }[];
};
const json = (
  value: unknown,
  status = 200,
  headers: Record<string, string> = {},
) =>
  Response.json(value, {
    status,
    headers: {
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      ...headers,
    },
  });
async function body(request: Request): Promise<any> {
  if (!request.headers.get("Content-Type")?.startsWith("application/json"))
    throw new InputError("body: Content-Type must be application/json");
  const reader = request.body?.getReader();
  if (!reader) throw new InputError("body: JSON object required");
  let size = 0;
  const chunks: Uint8Array[] = [];
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > 48000) {
      await reader.cancel();
      throw new InputError("body: maximum size is 48 KB");
    }
    chunks.push(value);
  }
  const data = new Uint8Array(size);
  let at = 0;
  for (const chunk of chunks) {
    data.set(chunk, at);
    at += chunk.length;
  }
  let result;
  try {
    result = JSON.parse(new TextDecoder().decode(data));
  } catch {
    throw new InputError("body: malformed JSON");
  }
  if (!result || typeof result !== "object" || Array.isArray(result))
    throw new InputError("body: JSON object required");
  return result;
}
function stale(job: Job, findings: Finding[]) {
  return (
    !!job.draft &&
    (!job.draftFindings ||
      JSON.stringify(job.draftFindings) !== JSON.stringify(findings))
  );
}
export class WorkspaceGate extends DurableObject<Env> {
  async fetch(request: Request) {
    const action = new URL(request.url).pathname.slice(1);
    if (!["create", "chat"].includes(action))
      return json({ error: "Unknown quota" }, 400);
    const now = Date.now(),
      window = Math.floor(now / 3600000);
    const result = await this.ctx.storage.transaction(async (tx) => {
      const current = await tx.get<{
        window: number;
        create: number;
        chat: number;
      }>("bucket");
      const bucket =
        current?.window === window ? current : { window, create: 0, chat: 0 };
      const key = action as "create" | "chat";
      if (bucket[key] >= (key === "create" ? 10 : 30)) return false;
      bucket[key]++;
      await tx.put("bucket", bucket);
      return true;
    });
    return json({ allowed: result }, result ? 200 : 429, {
      "Retry-After": String(Math.ceil(((window + 1) * 3600000 - now) / 1000)),
    });
  }
}
export class EvidenceCase extends DurableObject<Env> {
  async fetch(request: Request) {
    let input: any;
    // Consume the potentially slow request stream BEFORE observing shared state.
    try {
      if (request.method === "POST") input = await body(request);
    } catch (error) {
      return json(
        {
          error:
            error instanceof InputError ? error.message : "body: invalid input",
        },
        400,
      );
    }
    if (!["GET", "POST"].includes(request.method))
      return json({ error: "Method not allowed" }, 405);
    return this.ctx.blockConcurrencyWhile(async () => {
      const path = new URL(request.url).pathname;
      let state = await this.ctx.storage.get<State>("state");
      if (state && state.expiresAt <= Date.now()) {
        await this.ctx.storage.deleteAll();
        state = undefined;
      }
      if (request.method === "GET") {
        if (!state) return json({ error: "Case not found or expired" }, 404);
        const findings = assess(state.evidence, Date.now());
        return json({
          ...state,
          findings,
          jobs: state.jobs.map((j) => ({
            ...j,
            draftStale: stale(j, findings),
            legacyDraft: !!j.draft && !j.draft.claims,
          })),
        });
      }
      try {
        if (path.endsWith("/evidence")) {
          if (state)
            return json(
              {
                error:
                  "Evidence is immutable. Create a new case for revisions.",
              },
              409,
            );
          const evidence = parseEvidence(input),
            now = new Date().toISOString();
          state = {
            evidence,
            createdAt: now,
            expiresAt: Date.now() + 86400000,
            jobs: [],
            audit: [
              {
                at: now,
                event: "Evidence accepted; 24-hour retention started",
              },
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
          !/^[A-Za-z0-9-]{8,80}$/.test(input.key)
        )
          throw new InputError("key: provide 8–80 letters, digits or hyphens");
        if (
          typeof input.question !== "string" ||
          !input.question.trim() ||
          input.question.length > 1000
        )
          throw new InputError("question: provide 1–1000 characters");
        const previous = state.jobs.find((j) => j.key === input.key);
        if (previous)
          return previous.question === input.question
            ? json(previous)
            : json({ error: "Request key conflict" }, 409);
        if (state.jobs.length >= 10)
          return json({ error: "Case lifetime limit: 10 chat requests" }, 429);
        if (
          state.jobs.some(
            (j) => j.status === "pending" || j.status === "running",
          )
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
      } catch (error) {
        if (error instanceof InputError)
          return json({ error: error.message }, 400);
        console.error(
          JSON.stringify({
            event: "case_storage_error",
            code: "storage_error",
          }),
        );
        return json({ error: "Case storage unavailable; retry later" }, 503);
      }
    });
  }
  async alarm() {
    const lease = await this.ctx.blockConcurrencyWhile(async () => {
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
      await this.ctx.storage.setAlarm(
        Math.min(Date.now() + 90000, state.expiresAt),
      );
      const findings = assess(state.evidence, Date.now()),
        at = new Date().toISOString();
      const history: Turn[] = state.jobs
        .filter(
          (j) => j.status === "done" && j.draft?.claims && !stale(j, findings),
        )
        .slice(-3)
        .flatMap((j) => [
          { role: "user" as const, content: j.question },
          {
            role: "assistant" as const,
            content: j.draft!.claims.map((c) => c.text).join("\n"),
          },
        ]);
      return {
        evidence: state.evidence,
        key: job.key,
        question: job.question,
        attempt: job.attempts,
        findings,
        at,
        history,
      };
    });
    if (!lease) return;
    let draft: Draft | undefined,
      code: ErrorCode | undefined,
      timer: ReturnType<typeof setTimeout> | undefined;
    try {
      let result: unknown;
      try {
        result = await Promise.race([
          this.env.AI.run(
            this.env.MODEL as Parameters<Ai["run"]>[0],
            {
              messages: modelMessages(
                lease.evidence,
                lease.question,
                lease.findings,
                lease.history,
              ),
              max_tokens: 1800,
              response_format: {
                type: "json_schema",
                json_schema: modelSchema(lease.evidence),
              },
            } as never,
          ),
          new Promise<never>((_, reject) => {
            timer = setTimeout(() => reject(new ModelError("timeout")), 25000);
          }),
        ]);
      } catch (error) {
        throw error instanceof ModelError
          ? error
          : new ModelError("provider_error");
      }
      draft = validateDraft(parseModelOutput(result), lease.evidence);
    } catch (error) {
      code = error instanceof ModelError ? error.code : "provider_error";
      console.warn(
        JSON.stringify({
          event: "inference_failed",
          code,
          attempt: lease.attempt,
        }),
      );
    } finally {
      if (timer) clearTimeout(timer);
    }
    await this.ctx.blockConcurrencyWhile(async () => {
      // Never resurrect expired/deleted evidence after a slow external call.
      const current = await this.ctx.storage.get<State>("state");
      if (!current || current.expiresAt <= Date.now()) {
        await this.ctx.storage.deleteAll();
        return;
      }
      const job = current.jobs.find((j) => j.key === lease.key);
      if (!job || job.attempts !== lease.attempt || job.status !== "running")
        return;
      if (draft) {
        job.draft = draft;
        job.draftFindings = lease.findings;
        job.draftedAt = lease.at;
        job.status = "done";
        delete job.error;
        delete job.errorCode;
      } else {
        job.status = job.attempts >= 3 ? "failed" : "pending";
        job.errorCode = code;
        job.error = `Draft failed (${code}); no conclusion generated.`;
      }
      current.audit.push({
        at: new Date().toISOString(),
        event: `Draft ${job.status}; attempt ${job.attempts}`,
        ...(code ? { code } : {}),
      });
      await this.ctx.storage.put("state", current);
      await this.ctx.storage.setAlarm(
        job.status === "pending"
          ? Math.min(Date.now() + 1000 * 2 ** job.attempts, current.expiresAt)
          : current.expiresAt,
      );
    });
  }
}
export default {
  async fetch(request: Request, env: Env) {
    const url = new URL(request.url);
    if (url.pathname === "/health")
      return json({ ok: true, service: "evidence-desk" });
    if (!url.pathname.startsWith("/api/")) {
      const response = await env.ASSETS.fetch(request),
        headers = new Headers(response.headers);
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
    if (request.method === "POST" && match[2]) {
      const action = match[2] === "evidence" ? "create" : "chat";
      const gate = env.GATE.get(env.GATE.idFromName("workspace"));
      const quota = await gate.fetch(new Request(`https://internal/${action}`));
      if (quota.status === 429)
        return json(
          { error: `Workspace hourly ${action} limit reached` },
          429,
          { "Retry-After": quota.headers.get("Retry-After") || "3600" },
        );
      if (!quota.ok) return json({ error: "Quota service unavailable" }, 503);
    }
    return env.CASES.get(env.CASES.idFromName(match[1])).fetch(request);
  },
} satisfies ExportedHandler<Env>;
