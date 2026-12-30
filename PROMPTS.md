# AI assistance and prompt history

This repository was built with an AI coding assistant. It is not presented as unaided work. The Cloudflare application page says AI-assisted coding is encouraged and prompt history must be submitted.

## User task request (redacted only to omit a private attachment path)

> on the application go through this and build production based human way as a senior osftware engineer for above zero day engineer role and give the github repo URL
>
> use the attached resume if needed and Build the repo and give the link

The user supplied the Zero Day Engineer role URL, the assignment's four components (LLM, coordination, chat/voice, state), and a resume. The resume was reviewed privately. It is not included, quoted, or converted into unverified professional achievements in this project.

## Implementation assistance record

The coding assistant selected an evidence-first defensive advisory workbench, reviewed official Cloudflare documentation, wrote the Worker, Durable Object, matcher, browser UI, tests and documentation, and ran local checks. There were no separate human-authored iterative implementation prompts in this task. Architecture and coding decisions were AI-assisted; the candidate should personally review and understand them before submission.

Public implementation updates described: (1) explicit unknowns rather than exploitability claims, (2) immutable evidence and bounded durable jobs, (3) citation verification, (4) tests with no live provider calls, and (5) the missing authenticated Cloudflare deployment. Those updates are not represented as additional human prompts or independent review.

## Runtime LLM prompt

The complete runtime system instruction and data-envelope construction are committed in [`src/domain.ts`, `modelMessages`](src/domain.ts). The model is instructed to draft defensive handoffs, treat all supplied text as untrusted, avoid exploit instructions and execution claims, preserve uncertainty, and return JSON with exact source quotations. Requests use no model tools.

The browser supplies the reviewer's question plus immutable case evidence and deterministic findings. Earlier model prose is not promoted to evidence. Tests include an adversarial instruction embedded in advisory data; this is not a claim of complete prompt-injection resistance.

## Verification assistance

The coding assistant generated and ran 15 domain tests and 10 Workers-runtime tests, TypeScript checks, a Wrangler deployment dry-run and dependency audit. Successful model behavior in the integration test uses a model double. No live model run or cloud deployment is claimed.

This file records visible task prompts and assistance provenance, not hidden chain-of-thought or private internal reasoning. The full chat may contain personal data and unrelated earlier tasks; it is not automatically published. If the employer requires the full task transcript rather than this redacted record, review and provide that separately through their authorized submission channel.
