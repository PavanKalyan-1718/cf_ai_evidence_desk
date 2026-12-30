import { describe, it, expect, beforeEach } from "vitest";
import { exports, env } from "cloudflare:workers";
import { runInDurableObject, runDurableObjectAlarm } from "cloudflare:test";
const token = "test-only-reviewer-token-not-a-secret";
beforeEach(async () => {
  const b = (env as any).GATE;
  await runInDurableObject(
    b.get(b.idFromName("workspace")),
    async (_instance, state) => {
      await state.storage.deleteAll();
    },
  );
});
const evidence = () => ({
  advisory: "Synthetic advisory: example-parser requires review.",
  package: "pkg:npm/example-parser",
  affectedVersions: ["1.0.0"],
  inventory: [],
});
async function request(id: string, suffix = "", data?: unknown, auth = token) {
  return exports.default.fetch(
    `https://example.test/api/cases/${id}${suffix}`,
    {
      method: data ? "POST" : "GET",
      headers: {
        Authorization: `Bearer ${auth}`,
        "Content-Type": "application/json",
      },
      body: data ? JSON.stringify(data) : undefined,
    },
  );
}
describe("real Workers runtime and Durable Object storage", () => {
  it("health works without disclosing bindings", async () => {
    const r = await exports.default.fetch("https://example.test/health");
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ ok: true, service: "evidence-desk" });
  });
  it("rejects unauthorized access", async () =>
    expect(
      (await request(crypto.randomUUID(), " ", undefined, "wrong")).status,
    ).toBe(401));
  it("rejects cross-origin authenticated requests", async () => {
    const r = await exports.default.fetch(
      `https://example.test/api/cases/${crypto.randomUUID()}`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
          Origin: "https://evil.test",
        },
      },
    );
    expect(r.status).toBe(403);
  });
  it("persists evidence and returns explicit unknown", async () => {
    const id = crypto.randomUUID();
    expect((await request(id, "/evidence", evidence())).status).toBe(201);
    const state = (await (await request(id)).json()) as any;
    expect(state.evidence.advisory).toContain("Synthetic");
    expect(state.findings[0].status).toBe("unknown");
  });
  it("isolates cases and keeps evidence immutable", async () => {
    const id = crypto.randomUUID();
    await request(id, "/evidence", evidence());
    expect((await request(crypto.randomUUID())).status).toBe(404);
    expect((await request(id, "/evidence", evidence())).status).toBe(409);
  });
  it("deduplicates queue requests and rejects changed payloads", async () => {
    const id = crypto.randomUUID();
    await request(id, "/evidence", evidence());
    const job = { key: "request-123", question: "Summarize evidence" };
    expect((await request(id, "/chat", job)).status).toBe(202);
    expect((await request(id, "/chat", job)).status).toBe(200);
    expect(
      (await request(id, "/chat", { ...job, question: "Changed" })).status,
    ).toBe(409);
    const state = (await (await request(id)).json()) as any;
    expect(state.jobs).toHaveLength(1);
  });
  it("recovers queued work and terminates after three model failures", async () => {
    const id = crypto.randomUUID();
    await request(id, "/evidence", evidence());
    await request(id, "/chat", { key: "request-retry", question: "Summarize" });
    const binding = (env as any).CASES;
    const stub = binding.get(binding.idFromName(id));
    for (let i = 0; i < 3; i++) await runDurableObjectAlarm(stub);
    const state = (await (await request(id)).json()) as any;
    expect(state.jobs[0].status).toBe("failed");
    expect(state.jobs[0].attempts).toBe(3);
    expect(state.jobs[0].draft).toBeUndefined();
  });
  it("deletes expired case state", async () => {
    const id = crypto.randomUUID();
    await request(id, "/evidence", evidence());
    const binding = (env as any).CASES;
    const stub = binding.get(binding.idFromName(id));
    await runInDurableObject(stub, async (_instance, state) => {
      const value = await state.storage.get<any>("state");
      value.expiresAt = Date.now() - 1;
      await state.storage.put("state", value);
    });
    expect((await request(id)).status).toBe(404);
  });
  it("rejects oversized body", async () => {
    const r = await request(crypto.randomUUID(), "/evidence", {
      ...evidence(),
      advisory: "x".repeat(49000),
    });
    expect(r.status).toBe(400);
  });
  it("persists a draft from a controlled model double with validated citations", async () => {
    const id = crypto.randomUUID();
    await request(id, "/evidence", evidence());
    await request(id, "/chat", {
      key: "request-success",
      question: "Summarize",
    });
    const binding = (env as any).CASES;
    const stub = binding.get(binding.idFromName(id));
    await runInDurableObject(stub, async (instance) => {
      const bindings = (instance as any).env;
      const previous = bindings.AI;
      bindings.AI = {
        run: async () => ({
          response: JSON.stringify({
            claims: [
              {
                text: "The synthetic advisory requires human review.",
                citations: [
                  {
                    source: "advisory",
                    quote: "example-parser requires review.",
                  },
                ],
              },
            ],
          }),
        }),
      };
      try {
        await (instance as any).alarm();
      } finally {
        bindings.AI = previous;
      }
    });
    const state = (await (await request(id)).json()) as any;
    expect(state.jobs[0].status).toBe("done");
    expect(state.jobs[0].draft.claims[0].citations[0].source).toBe("advisory");
  });
});
