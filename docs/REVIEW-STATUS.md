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

- Fresh-clone real inference: code/configuration prepared, but an authenticated paid provider run has not occurred.
- Live deployment URL and private-window reviewer access: no authenticated deployment or reviewer token distribution yet.
- Real-model pass rate/failures: no run, no invented report. See results/STATUS.md.
- Candidate can explain every line without notes: requires the candidate's own review and practice; automation cannot certify it.
- Production readiness: single shared-token workspace; tenant identities, edge/IP request limiting, cost alerts and staging evidence remain necessary.

This checklist does not replace the factual assistance disclosure in PROMPTS.md.
