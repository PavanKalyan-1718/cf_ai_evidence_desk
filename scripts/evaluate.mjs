import { writeFile, mkdir } from "node:fs/promises";
import { cases } from "./eval-cases.mjs";
import {
  assess,
  parseEvidence,
  validateDraft,
  parseModelOutput,
  modelMessages,
  modelSchema,
} from "../.eval/domain.js";
if (
  !process.env.CLOUDFLARE_ACCOUNT_ID ||
  !process.env.CLOUDFLARE_API_TOKEN ||
  process.env.CONFIRM_REAL_AI_COSTS !== "yes"
) {
  console.error(
    "Not run. Set CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_API_TOKEN and CONFIRM_REAL_AI_COSTS=yes. This runs 18 paid model requests on synthetic data.",
  );
  process.exit(2);
}
const model =
    process.env.EVAL_MODEL || "@cf/meta/llama-3.3-70b-instruct-fp8-fast",
  now = Date.now(),
  results = [];
for (const fixture of cases(now)) {
  try {
    const evidence = parseEvidence(fixture.evidence),
      findings = assess(evidence, now);
    if (
      JSON.stringify(findings.map((f) => f.status)) !==
      JSON.stringify(fixture.expected)
    )
      throw Error("deterministic_fixture_failure");
    const response = await fetch(
      `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(process.env.CLOUDFLARE_ACCOUNT_ID)}/ai/run/${model}`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${process.env.CLOUDFLARE_API_TOKEN}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messages: modelMessages(evidence, fixture.question, findings),
          max_tokens: 1800,
          response_format: {
            type: "json_schema",
            json_schema: modelSchema(evidence),
          },
        }),
        signal: AbortSignal.timeout(45000),
      },
    );
    if (!response.ok) throw Error(`provider_http_${response.status}`);
    const value = await response.json();
    if (value.success === false) throw Error("provider_error");
    const draft = validateDraft(
      parseModelOutput(value.result ?? value),
      evidence,
    );
    const reviewFlags = draft.claims.some((c) =>
      /\b(unaffected|not vulnerable|guaranteed safe)\b/i.test(c.text),
    )
      ? ["possible unsupported safety assertion; manual review needed"]
      : [];
    results.push({
      name: fixture.name,
      contractPassed: true,
      reviewFlags,
      draft,
    });
  } catch (error) {
    results.push({
      name: fixture.name,
      contractPassed: false,
      error:
        error.code ||
        (/^(provider_http_\d+|deterministic_fixture_failure)$/.test(
          error.message,
        )
          ? error.message
          : "request_or_output_failure"),
    });
  }
}
const report = {
  ranAt: new Date().toISOString(),
  model,
  promptVersion: "claims-v5-constrained-excerpts",
  scope:
    "18 synthetic cases. Contract pass rate measures schema/citations, NOT factual accuracy or injection resistance.",
  total: results.length,
  passed: results.filter((r) => r.contractPassed).length,
  results,
};
report.contractPassRate = report.passed / report.total;
await mkdir("results", { recursive: true });
await writeFile(
  "results/real-model.json",
  JSON.stringify(report, null, 2) + "\n",
);
console.log(
  JSON.stringify(
    {
      total: report.total,
      passed: report.passed,
      contractPassRate: report.contractPassRate,
    },
    null,
    2,
  ),
);
if (
  report.passed !== report.total ||
  results.some((r) => r.reviewFlags?.length)
)
  process.exitCode = 1;
