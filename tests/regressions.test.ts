import { describe, it, expect, vi, beforeEach } from "vitest";
import { exports, env } from "cloudflare:workers";
import { runInDurableObject } from "cloudflare:test";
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
const data = () => ({
  advisory: "Synthetic advisory: example-parser requires review.",
  package: "pkg:npm/example-parser",
  affectedVersions: ["1.0.0"],
  inventory: [],
});
const valid = {
  claims: [
    {
      text: "The advisory requires human review.",
      citations: [
        { source: "advisory", quote: "example-parser requires review." },
      ],
    },
  ],
};
function stub(id: string) {
  const b = (env as any).CASES;
  return b.get(b.idFromName(id));
}
async function api(id: string, path = "", body?: unknown) {
  return exports.default.fetch(`https://example.test/api/cases/${id}${path}`, {
    method: body ? "POST" : "GET",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
  });
}
async function queue(id: string, key = "request-one", question = "Summarize") {
  return api(id, "/chat", { key, question });
}
async function model(
  id: string,
  run: (model: string, input: any, state: any) => Promise<unknown>,
) {
  return runInDurableObject(stub(id), async (instance, state) => {
    const bindings = (instance as any).env,
      previous = bindings.AI;
    bindings.AI = { run: (m: string, i: any) => run(m, i, state) };
    try {
      await (instance as any).alarm();
    } finally {
      bindings.AI = previous;
    }
  });
}
describe("review regressions", () => {
  it("classifies bad JSON without retaining provider text", async () => {
    const id = crypto.randomUUID();
    await api(id, "/evidence", data());
    await queue(id);
    await model(id, async () => ({
      response: "untrusted-invalid-provider-output",
    }));
    const s = (await (await api(id)).json()) as any;
    expect(s.jobs[0].errorCode).toBe("bad_json");
    expect(JSON.stringify(s)).not.toContain(
      "untrusted-invalid-provider-output",
    );
  });
  it("classifies invalid citations", async () => {
    const id = crypto.randomUUID();
    await api(id, "/evidence", data());
    await queue(id);
    await model(id, async () => ({
      response: {
        claims: [
          {
            text: "Unsupported",
            citations: [{ source: "advisory", quote: "invented quotation" }],
          },
        ],
      },
    }));
    expect(((await (await api(id)).json()) as any).jobs[0].errorCode).toBe(
      "bad_citation",
    );
  });
  it("classifies a provider timeout", async () => {
    const id = crypto.randomUUID();
    await api(id, "/evidence", data());
    await queue(id);
    const original = setTimeout;
    const timer = vi
      .spyOn(globalThis, "setTimeout")
      .mockImplementation(((fn: any, ms: any, ...args: any[]) =>
        original(fn, ms === 25000 ? 0 : ms, ...args)) as any);
    try {
      await model(id, async () => new Promise(() => {}));
      expect(((await (await api(id)).json()) as any).jobs[0].errorCode).toBe(
        "timeout",
      );
    } finally {
      timer.mockRestore();
    }
  });
  it("concurrent evidence posts have exactly one winner", async () => {
    const id = crypto.randomUUID();
    const results = await Promise.all([
      api(id, "/evidence", data()),
      api(id, "/evidence", {
        ...data(),
        advisory: "Different synthetic advisory text",
      }),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
  });
  it("concurrent different chat posts cannot overwrite jobs", async () => {
    const id = crypto.randomUUID();
    await api(id, "/evidence", data());
    const results = await Promise.all([
      queue(id, "request-one"),
      queue(id, "request-two"),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual([202, 409]);
    expect(((await (await api(id)).json()) as any).jobs).toHaveLength(1);
  });
  it("object-shaped provider result is saved with its input findings", async () => {
    const id = crypto.randomUUID();
    await api(id, "/evidence", data());
    await queue(id);
    await model(id, async (_m, input) => {
      expect(input.response_format.type).toBe("json_schema");
      return { response: valid };
    });
    const state = (await (await api(id)).json()) as any;
    expect(state.jobs[0].status).toBe("done");
    expect(state.jobs[0].draftFindings).toEqual(state.findings);
    expect(state.jobs[0].draftedAt).toBeTruthy();
    expect(state.jobs[0].draftStale).toBe(false);
  });
  it("expiry during inference cannot resurrect the case", async () => {
    const id = crypto.randomUUID();
    await api(id, "/evidence", data());
    await queue(id);
    await model(id, async (_m, _i, state) => {
      const value = await state.storage.get("state");
      value.expiresAt = Date.now() - 1;
      await state.storage.put("state", value);
      return { response: valid };
    });
    expect((await api(id)).status).toBe(404);
  });
  it("deletion during inference cannot resurrect the case", async () => {
    const id = crypto.randomUUID();
    await api(id, "/evidence", data());
    await queue(id);
    await model(id, async (_m, _i, state) => {
      await state.storage.deleteAll();
      return { response: valid };
    });
    expect((await api(id)).status).toBe(404);
  });
  it("follow-up includes bounded context but not additional evidence", async () => {
    const id = crypto.randomUUID();
    await api(id, "/evidence", data());
    await queue(id);
    await model(id, async () => ({ response: valid }));
    await queue(id, "request-followup", "What should the owner verify next?");
    await model(id, async (_m, input) => {
      const envelope = JSON.parse(input.messages[1].content);
      expect(envelope.conversation.trustedAsEvidence).toBe(false);
      expect(envelope.conversation.turns).toHaveLength(2);
      expect(envelope.sources).toEqual({
        advisory: data().advisory,
        intake: `Requested package: ${data().package}\nAffected exact versions: ${data().affectedVersions.join(", ")}\nInventory records supplied: 0.`,
      });
      return { response: valid };
    });
    expect(((await (await api(id)).json()) as any).jobs[1].status).toBe("done");
  });
  it("draft becomes stale when inventory crosses freshness boundary", async () => {
    const id = crypto.randomUUID(),
      now = Date.now();
    const e = {
      ...data(),
      inventory: [
        {
          purl: "pkg:npm/example-parser",
          version: "1.0.0",
          artifact: "build-one",
          deployment: "staging-one",
          observedAt: new Date(now - 7200000).toISOString(),
        },
      ],
    };
    await api(id, "/evidence", e);
    await queue(id);
    await model(id, async () => ({ response: valid }));
    const clock = vi.spyOn(Date, "now").mockReturnValue(now + 23 * 3600000);
    try {
      const state = (await (await api(id)).json()) as any;
      expect(state.jobs[0].draftStale).toBe(true);
      expect(state.findings[0].status).toBe("unknown");
    } finally {
      clock.mockRestore();
    }
  });
  it("safe provider errors do not retain payloads", async () => {
    const id = crypto.randomUUID();
    await api(id, "/evidence", data());
    await queue(id);
    await model(id, async () => {
      throw Error("secret response should not be logged");
    });
    const state = (await (await api(id)).json()) as any;
    expect(state.jobs[0].errorCode).toBe("provider_error");
    expect(JSON.stringify(state)).not.toContain("secret response");
  });
  it("quota limits case creation across different objects", async () => {
    for (let i = 0; i < 10; i++)
      expect((await api(crypto.randomUUID(), "/evidence", data())).status).toBe(
        201,
      );
    const response = await api(crypto.randomUUID(), "/evidence", data());
    expect(response.status).toBe(429);
    expect(Number(response.headers.get("Retry-After"))).toBeGreaterThan(0);
  });
  it("quota limits chat across cases", async () => {
    const gate = (env as any).GATE;
    const s = gate.get(gate.idFromName("workspace"));
    for (let i = 0; i < 30; i++)
      expect((await s.fetch("https://internal/chat")).status).toBe(200);
    expect((await s.fetch("https://internal/chat")).status).toBe(429);
  });
});
