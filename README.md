# Evidence Desk

[![Verify](https://github.com/PavanKalyan-1718/cf_ai_evidence_desk/actions/workflows/verify.yml/badge.svg)](https://github.com/PavanKalyan-1718/cf_ai_evidence_desk/actions)

An AI-assisted disclosure workbench on Cloudflare: **evidence in, explicit uncertainty out**. Built for the Zero Day Engineer optional assignment. No exploit execution, automatic patching, or invented production results.

![Architecture and trust boundaries](docs/architecture.svg)

## Assignment components

| Requirement             | Implementation                                                                      |
| ----------------------- | ----------------------------------------------------------------------------------- |
| LLM                     | Workers AI binding, Llama 3.3 70B FP8; source-quoted incident handoff drafts        |
| Workflow / coordination | Durable Object job queue, alarms, watchdog, retry budget and idempotency            |
| User input              | Browser chat with advisory intake and structured deployment inventory               |
| Memory / state          | SQLite-backed Durable Object storage, immutable evidence, chat jobs and audit trail |

This is a working Cloudflare-targeted implementation with local runtime tests, not a claim of production operation. Live inference and deployment require an authorized Cloudflare account and have not been verified here.

## The problem

During advisory response, a matching package name is often mistaken for confirmed exposure—or stale inventory for proof of safety. This application separates exact package/version evidence from the unknowns. An LLM drafts a readable handoff; deterministic code controls matching, citation checks, permissions, retention and job transitions.

## Quick start

Requires Node 24+, npm, a Cloudflare account with Workers AI and Durable Objects access, and billing authorization for remote inference.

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

Open Wrangler's printed URL (normally http://localhost:8787). Enter your application workspace token, **not** a Cloudflare API credential. Load the synthetic example, create a case, authorize transmission to Workers AI, and ask for an evidence-based handoff. The AI binding uses Cloudflare inference even when the Worker runs locally; there is no fake local model fallback. Verification tests require no login and make no model calls.

## Two-minute walkthrough

1. Click **Load synthetic example**. It explicitly represents a fictional advisory, two builds and two deployments.
2. Create the immutable case. One fresh exact version match is shown; the other remains unknown, not unaffected.
3. Ask: “What evidence do we have, what is unknown, and what should the owner verify?”
4. Watch the queued/running/done state. Expand the audit trail and verify the quoted sources.
5. Reload and re-enter the token; the URL case identifier reloads persisted state. Create a new case to revise evidence.

## Verification evidence

- TypeScript check and Wrangler deployment bundle dry-run pass locally.
- Domain tests cover malformed inputs, exact identity, stale/future timestamps, missing inventory, unknown versions and citation rejection.
- Workers-runtime tests use real local Durable Object storage: authorization, origin enforcement, case isolation, immutable evidence, queue idempotency, failure budget and expiry.
- A successful model response is tested with an explicitly controlled model double, **not** live Llama inference. Failed provider access never silently produces a successful answer.
- Dependency audit is included in CI. The lockfile captures the exact resolved toolchain.

## Deployment

Review costs and [security boundaries](docs/SECURITY.md) before deployment. No cloud resources are created by tests or `deploy:check`.

```sh
npx wrangler secret put APP_TOKEN
npm run deploy
```

Use a new random application secret. The configured `v1` migration creates a SQLite Durable Object class. Set environment-specific Worker names before staging/production promotion. For rollback, restore a known-good Worker version; do not remove or rename persisted Durable Object classes. The deployment URL must come from your actual deploy output—none is fabricated here.

## What the matcher establishes

An exact, case-sensitive versionless package URL and exact version string must match, with inventory observed within 24 hours. This is **component-version-match**, not confirmed exploitability. Other evidence is **unknown**. There is no semver-range interpretation, signature validation, dependency reachability proof, SBOM parser, or claim of complete inventory coverage.

AI output must be JSON with a bounded summary and at least one exact quotation from the supplied source. Citation validation proves the quotation exists, not that every generated sentence follows from it. A reviewer must verify the draft. Prompt instructions alone do not establish immunity to prompt injection.

## Engineering notes

- [Design decisions](docs/DECISIONS.md)
- [Security, privacy and threat boundaries](docs/SECURITY.md)
- [Operations and recovery runbook](docs/RUNBOOK.md)
- [Synthetic input](examples/evidence.json)

## Limits and next steps

Single trusted reviewer workspace with one shared application token; case IDs are not authorization tokens. All authenticated reviewers share workspace access. Before real disclosures: add Cloudflare Access identity, tenant-scoped authorization, account-level request/creation rate limits, secrets rotation, monitored inference budgets, explicit retention policy, live inference evaluation and staged deployment evidence. Current per-case limits do not stop an authorized user from creating many cases. Inference retries can duplicate provider billing; draft state is idempotent but model calls are not exactly-once. No production secrets, resume contents, client identities or real incident data are included.

## AI assistance disclosure

AI coding assistance was used to build and test this project. It is not represented as an unaided assessment submission. Review the implementation and be ready to explain every decision; follow any additional employer disclosure requirements.

See [PROMPTS.md](PROMPTS.md) for the visible task prompt, assistance record and runtime prompt source. The role specifically requests prompt history.

## Cloudflare references

- https://developers.cloudflare.com/durable-objects/
- https://developers.cloudflare.com/workers-ai/models/llama-3.3-70b-instruct-fp8-fast/
- https://developers.cloudflare.com/workers/testing/vitest-integration/
