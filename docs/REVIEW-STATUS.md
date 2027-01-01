# Acceptance status

## Implemented and locally tested

- Structured claim output; object/string parsing and per-claim citation validation.
- Safe error codes and configured observability without evidence logging.
- Body-before-state handling, serialized mutations, concurrency regressions.
- Expiry/deletion after inference cannot resurrect evidence.
- Draft findings snapshots and stale/legacy markers.
- Bounded follow-up context labeled as non-evidence.
- Field-specific validation; polling retry/backoff; file upload and fresh sample generation.
- Persisted workspace-wide case/chat quotas.
- Eighteen real-model evaluation fixtures and an opt-in execution/reporting harness.

## Not complete / not claimed

- Live real-model answer and follow-up: both succeeded on their first attempts after source/excerpt constraints. A separate fresh-clone authenticated deployment is not certified.
- Deployment is live; private-window reviewer access and reviewer token distribution are not verified.
- Real-model evaluation: 18/18 contract checks passed; two lexical flags remain, with manual review. Earlier failures are preserved. Full results and semantic concerns are in results/STATUS.md.
- Candidate can explain every line without notes: requires the candidate's own review and practice; automation cannot certify it.
- Production readiness: single shared-token workspace; tenant identities, edge/IP request limiting, cost alerts and staging evidence remain necessary.

This checklist does not replace the factual assistance disclosure in PROMPTS.md.
