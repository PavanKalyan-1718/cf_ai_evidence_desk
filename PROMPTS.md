# Prompt history and assistance record

AI coding assistance was used to implement and test this project. The owner supplied the task and a detailed technical review. Authorship percentages were not measured and are not asserted.

## Initial user request

> on the application go through this and build production based human way as a senior osftware engineer for above zero day engineer role and give the github repo URL
>
> use the attached resume if needed and Build the repo and give the link

The user supplied the Cloudflare Zero Day Engineer role link, its four assignment components (LLM, coordination, chat/voice and state), and a resume. The resume and private attachment path are omitted here; no client information or personal resume claims are published.

## Initial implementation assistance

The coding assistant selected the evidence-first application, generated the original Worker/Durable Object/UI/tests/docs and ran the checks. The original verification used model doubles, not live inference. This record does not credit those generated code changes as unaided owner implementation.

## Subsequent user review request

The owner supplied the following technical directions (condensed for readability, not a verbatim full transcript):

1. Use `wrangler dev`, explain real inference costs, request structured model output and parse object responses.
2. Record safe timeout/provider/JSON/citation error codes; enable observability without evidence logs.
3. Read request bodies before state, prevent expiry-time resurrection, snapshot findings and mark old drafts stale.
4. Return actionable field errors; recover polling with backoff; fix stale samples; support file upload; include bounded follow-up context.
5. Cite individual claims, reject field-name quotes, add 15–20 synthetic evaluations and report real-model outcomes only after running.
6. Rate-limit workspace creation/chat, not merely per-case jobs.
7. Add race, response-shape, inference-expiry and follow-up regressions.
8. Put live status, screenshot, three-step walkthrough, decisions and limits at the top of the README; keep disclosure and record new prompts.
9. Acceptance criteria: a fresh clone gets a real answer, private-window demo access works, race tests pass, follow-ups work and the candidate can explain the changed code.

### Requested disclosure edit

The user requested describing AI involvement as approximately 20–25% and the remaining implementation as their own. No time or code-attribution measurements support that split, so it was not added. The record instead distinguishes the user's task and detailed review from the AI-assisted code and tests. This is not a claim that the code was written without AI.

## Deployment and verification request

The next user request was to deploy the application, obtain one real response and follow-up, execute the cost-confirmed live evaluation and commit outcomes including failures, correct two referenced problems with regression tests, publish the real live URL, distribute reviewer access privately, and clarify this prompt record.

The two problems were not identified in that message, so clarification was requested rather than guessing. Local checks found no configured Cloudflare account ID or evaluation API token. No account credentials, reviewer tokens, deployment URL or model results are manufactured in this record. These steps require authenticated account access; reviewer-token delivery also requires an identified private recipient/channel.

## Revision assistance and deviations

The coding assistant implemented the review changes, wrote and ran the regressions, and added the 18-case live-evaluation harness. Structured output now uses **claims with citations per claim**, rather than retaining a free-form summary with a shared citation list. This implements the stronger per-claim trust requirement in the review.

At that revision, live deployment and actual evaluation were unverified. The subsequent authorized run is recorded below. Private-window reviewer access and the candidate's personal code understanding remain unverified.

## Authorized deployment and live verification

The user requested: "authorized, deploy it and test the real answer and follow-up, run the live evaluation and commit the results including failures" after personally completing Cloudflare OAuth approval. The assistant deployed the existing Worker, configured a private application secret, ran all 50 local tests, executed the 18-case real-model evaluation, and added a repeatable synthetic two-question smoke script. The evaluation passed only 2/18 contract checks; all 16 citation failures are preserved. A passing quote was also manually identified as not substantiating its claim. Initial TLS failures and failed live draft attempts are retained. No claim of a successful live conversation or production readiness is made merely because deployment succeeded.

The final deployed answer and follow-up both failed after three citation-validation attempts. A test rerun with the new private development secret exposed a test-token override; the assistant pinned the synthetic test identity in the Vitest Miniflare configuration and reran all 50 tests successfully. No model validation rule was relaxed to make the live results pass.

## Citation repair request and implementation

The user requested: "Fix the AI citation failures, test the real answer and follow-up again, and push everything to GitHub so I can share the repo on the job application."

The assistant inspected synthetic provider outputs and found invented excerpts, inconsistent source representations, and typographic corruption when copying JSON punctuation. A shared canonical source map, citable immutable intake metadata, labeled inventory records, and request-specific source/excerpt enums were added. Exact-match validation, minimum quote length, field-name rejection, source pairing, bounded retries and failure visibility remain in place; no fuzzy quote repair or canned successful answer was introduced. Unit and runtime regressions cover these boundaries. A development-only transitive `ws` override pins a patched compatible version after an audit finding.

Intermediate failed runs are retained as versioned JSON reports. The final deployed answer and follow-up both completed on their first attempt. Mechanical citation success does not prove full semantic support: a short version quote can still accompany a broad claim, so the documentation retains the human-review limitation. See results/STATUS.md for actual final evaluation outcomes, not an authorship or quality percentage invented for the application.

## Current runtime model prompt

The full, versioned system instruction and request envelope live in [src/domain.ts](src/domain.ts), in `modelMessages`. They label advisory text, questions and bounded conversation as untrusted; conversation is explicitly not evidence. The model has no tools, cannot execute changes and is instructed not to provide exploit guidance or unsupported safety conclusions. Per-claim exact citations are checked in code.

This file records visible task prompts and assistance provenance, not hidden chain-of-thought. Unrelated conversation and private resume contents are not published. If the employer needs a complete task transcript rather than this redacted/condensed record, provide it through their authorized channel after privacy review.
