import { readFile, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { validateDraft } from "../.eval/domain.js";

const base = process.env.LIVE_URL;
const token = process.env.APP_TOKEN;
const loopback = base === "http://localhost:8787";
if (
  (!base?.startsWith("https://") && !loopback) ||
  !token ||
  process.env.CONFIRM_REAL_AI_COSTS !== "yes"
) {
  throw Error("Set LIVE_URL, APP_TOKEN and CONFIRM_REAL_AI_COSTS=yes");
}
const evidence = JSON.parse(
  await readFile(new URL("../examples/evidence.json", import.meta.url), "utf8"),
);
for (const item of evidence.inventory)
  item.observedAt = new Date().toISOString();
const caseId = randomUUID();
const report = {
  execution: loopback
    ? "local Worker with real remote Workers AI"
    : "deployed Worker",
  ranAt: new Date().toISOString(),
  url: base,
  caseId,
  evidence,
  turns: [],
};
async function request(path, input) {
  const response = await fetch(`${base}/api/cases/${caseId}${path}`, {
    method: input ? "POST" : "GET",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    ...(input ? { body: JSON.stringify(input) } : {}),
    signal: AbortSignal.timeout(20000),
  });
  if (!response.ok) throw Error(`application_http_${response.status}`);
  return response.json();
}
try {
  await request("/evidence", evidence);
  for (const question of [
    "Summarize the component matches and evidence gaps for a human handoff.",
    "Following up on that handoff: does the match prove exploitability, and what evidence is still missing?",
  ]) {
    const key = randomUUID();
    await request("/chat", { key, question });
    let job;
    for (let i = 0; i < 100; i++) {
      const state = await request("");
      job = state.jobs.find((entry) => entry.key === key);
      if (job && ["done", "failed"].includes(job.status)) break;
      await new Promise((resolve) => setTimeout(resolve, 2000));
    }
    report.turns.push({ question, job });
    if (job?.status === "done") validateDraft(job.draft, evidence);
  }
  report.passed = report.turns.every((turn) => turn.job?.status === "done");
  if (!report.passed) report.error = "one_or_more_jobs_failed";
} catch (error) {
  report.passed = false;
  report.error = /^[a-z_0-9]+$/.test(error.message)
    ? error.message
    : "smoke_check_failed";
  if (
    typeof error.cause?.code === "string" &&
    /^[A-Z_0-9/]+$/.test(error.cause.code)
  ) {
    report.transportCode = error.cause.code;
  }
} finally {
  await writeFile(
    loopback ? "results/local-real-ai-smoke.json" : "results/live-smoke.json",
    JSON.stringify(report, null, 2) + "\n",
  );
}
console.log(
  JSON.stringify({
    passed: report.passed,
    turns: report.turns.length,
    error: report.error,
  }),
);
if (!report.passed) process.exitCode = 1;
