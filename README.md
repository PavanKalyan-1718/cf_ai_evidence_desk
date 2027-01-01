# Evidence Desk

[![Verify](https://github.com/PavanKalyan-1718/cf_ai_evidence_desk/actions/workflows/verify.yml/badge.svg)](https://github.com/PavanKalyan-1718/cf_ai_evidence_desk/actions)

**Try Evidence Desk: [Open the live app](https://cf-ai-evidence-desk.cf-ai-evidence-desk.workers.dev).** If you're reviewing my application, the walkthrough below is the quickest way to explore the project. You'll need an access token from me; you don't need to install anything or have a Cloudflare account.

## **Try It Yourself**

I wanted the handoff to be easy to inspect: start with a small inventory, see what matches, and ask questions without losing track of the original evidence. Here's how I'd walk you through it.

**Open [Evidence Desk](https://cf-ai-evidence-desk.cf-ai-evidence-desk.workers.dev). If you don't have the access token, reply to me in our application or recruiter email thread and I'll share it privately.**

I've kept the token out of this public README because it opens a shared workspace and enables billable AI requests. **Please use the synthetic example, not confidential data, and don't post the token in GitHub issues.**

1. **Paste the token I shared** into **Workspace access token**.
2. **Click Load synthetic example**, then **Create immutable case**. You'll see an exact component/version match. That means the inventory matches the supplied version, not that exploitability is proven.
3. **Try this question:** `Summarize the component matches and evidence gaps for a human handoff.` Check the authorization checkbox for this synthetic evidence, then click **Queue AI draft**.
4. **Read the draft alongside its quotes.** Each claim shows a source ID and an exact excerpt so you can check what the answer is based on.
5. **Then ask:** `Does this match prove exploitability, and what evidence is still missing?` Click **Queue AI draft** again. The **Audit trail** shows the case's processing history.

**What to look for:** a cited answer, an explicit distinction between a match and exploitability, and a follow-up that stays grounded in the original evidence. The latest live check completed both answers on their first attempt; 18/18 citation-contract checks and 56 automated tests passed. I've kept the [earlier failures](results/STATUS.md) and [manual review notes](results/MANUAL-REVIEW.md) visible too. An exact quote doesn't guarantee that every detail in a claim is supported, so I wouldn't use these drafts as an autonomous incident verdict.

**If something gets in the way:** check for extra spaces in the token, and enter it again after refreshing the page. A quota error means the shared hourly request limit has been reached. To change the evidence, choose **New case**; existing evidence is immutable and cases expire after 24 hours. If you're unable to test it, let me know in our email thread.

![Local interface with synthetic evidence; not a live model result](docs/screenshot.jpg)

## Try it in three steps

1. Follow [setup](#setup), enter your application workspace token, then load the synthetic example or upload an inventory JSON file.
2. Create a case. Review the exact package/version matches and unknowns.
3. Ask for a handoff, inspect each claim's quotation, then ask a follow-up. Conversation is context, never evidence. Review findings timestamps and stale-draft warnings.

## Decisions and limits

I kept exposure matching deterministic: a component/version match does not establish exploitability. A Durable Object owns each immutable case and its queued jobs; a second Durable Object enforces workspace-wide write quotas. The LLM produces individually cited claims, not an uncited verdict.

**Known limits:** one shared-token workspace, no tenant-specific identity, exact versions only, no SBOM/signature verification, no exploit execution or automatic patching. Valid source quotes do not prove semantic correctness or fully support every detail in a broad claim. Do not use this deployment for real incident decisions or confidential evidence. Authenticated users share workspace access.

## Setup

Requires Node 24+, npm, Cloudflare Workers AI/Durable Objects access, and approval for cloud usage.

```sh
npm ci
npm run check
npm test
npm run deploy:check
cp .dev.vars.example .dev.vars
# Set APP_TOKEN in .dev.vars to a random secret of at least 24 characters.
npx wrangler login
npm run dev
```

**Local runs call real Workers AI and can incur charges.** `npm run dev` uses `wrangler dev`; the AI binding calls Cloudflare even when the Worker runs locally. Browser consent explicitly authorizes sending case evidence. Tests use model doubles and make no inference calls. Enter the application token, never a Cloudflare API token, into the UI.

The checked-in sample has an intentionally old timestamp to exercise stale evidence. To generate a fresh upload:

```sh
npm run --silent sample > fresh-evidence.json
```

Or use **Load synthetic example**, which generates current timestamps. File upload accepts an inventory array or the complete evidence JSON and previews it before submission.

## Assignment components

| Requirement  | Implementation                                                                                          |
| ------------ | ------------------------------------------------------------------------------------------------------- |
| LLM          | Workers AI Llama 3.3; structured JSON claims with a quote for each claim                                |
| Coordination | Case Durable Object, persisted job states, watchdog alarms, bounded retries                             |
| Chat         | Browser conversation with six bounded prior turns labeled as non-evidence                               |
| Memory       | Immutable evidence, findings snapshots, claim drafts and audit history in SQLite-backed Durable Objects |

![Architecture and trust boundaries](docs/architecture.svg)

## Correctness boundaries

Request bodies are consumed before reading shared case state. Storage mutations are serialized; the provider call runs outside that section. After inference, the case is reloaded and its expiry and job attempt checked before saving. Missing or expired state is never resurrected.

Every successful draft stores the findings and timestamp used at inference. Reads recompute current findings and flag stale or legacy drafts. Stale output is excluded from subsequent conversation context.

Object-shaped and JSON-string model responses are supported. Each claim must have an exact, meaningful quotation; field-name-only citations are rejected. The prompt and validator use the same labeled source strings, with immutable intake metadata for missing-inventory claims. Request-specific schema enums constrain generated source IDs and excerpts; server-side source/quote checks remain mandatory. Schema and quotation validation are not factual entailment checks.

## Failure visibility and quotas

Safe codes: `timeout`, `provider_error`, `bad_json`, `bad_citation`. They are stored in the job/audit trail and logged without question, advisory, inventory, token or provider response text. Observability is enabled with invocation logs and traces disabled; account/platform metadata policies remain separate.

A persisted workspace limiter allows **10 evidence-creation attempts/hour and 30 chat attempts/hour**, shared across all case IDs, plus ten chat jobs per case. Counters use atomic storage transactions and fixed clock-hour windows; retries consume quota. HTTP 429 includes Retry-After. Model retries are capped at three. Inference calls/billing are not exactly-once.

Add Cloudflare Access, IP/platform request limits, identity-scoped policies and billing alerts before exposing real disclosures. Read/polling traffic is not throttled by the application limiter.

## Tests and real-model evaluation

`npm test` includes domain, browser polling, synthetic-fixture and real Workers-runtime tests. Regression coverage includes concurrent evidence/chat posts, object-shaped output, expiry/deletion during inference, follow-ups, draft freshness, all four error codes and workspace quota enforcement.

The [18 synthetic cases](scripts/eval-cases.mjs) include prompt injection, stale/future/missing inventory, identity mismatch and mixed deployments. To run actual model evaluation, set CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN in your server shell, then:

```sh
CONFIRM_REAL_AI_COSTS=yes npm run eval:live
```

This sends 18 real model requests and writes `results/real-model.json`. The latest authorized January 1, 2027 run passed **18/18 schema/citation checks**, compared with **2/18** in the original run. Two conservative lexical review flags remain in the raw report, so the command exited 1 despite all contract checks passing. Manual review found both flagged statements reject an unaffected conclusion; no flag was removed. The contract pass rate is not factual accuracy or guaranteed injection resistance. See [current status](results/STATUS.md) and [manual semantic review](results/MANUAL-REVIEW.md).

To repeat the deployed answer/follow-up smoke check after compiling with `npm run eval:live`, supply `LIVE_URL`, `APP_TOKEN`, and `CONFIRM_REAL_AI_COSTS=yes` to `node scripts/smoke-live.mjs`. Use synthetic evidence only. Reports contain no access token. Each question can trigger up to three paid inference attempts.

## Deployment

```sh
npx wrangler secret put APP_TOKEN
npm run deploy
```

Deployment and inference incur costs. Deployment was executed on December 30, 2026; the application token is stored as a Worker secret, never in the repository. Migrations `v1` and `v2` create case and quota objects; preserve existing class names and migrations. Private-window reviewer access and private token distribution have not been verified. Add identity/edge controls before handling real disclosures.

## Review material

- [Design decisions](docs/DECISIONS.md)
- [Security boundaries](docs/SECURITY.md)
- [Operations runbook](docs/RUNBOOK.md)
- [Review acceptance status](docs/REVIEW-STATUS.md)
- [Prompt history and assistance disclosure](PROMPTS.md)

AI coding assistance was used for implementation and tests; the repository owner supplied the task and detailed engineering review. No measured authorship percentage is claimed. The candidate must review the source and explain the changed behavior before submission.
