# Operations and recovery

## Model errors

Inspect safe job/audit/log codes: timeout (25-second budget), provider_error, bad_json, bad_citation. Raw provider messages and evidence are deliberately excluded. The job retries at most three times and then fails visibly. Fix access/configuration or investigate synthetic evidence; do not replace failures with canned successful drafts.

## Recovery and expiry

A watchdog alarm is scheduled before inference. Interrupted work can be retried; billing/provider invocation is not exactly-once. The provider timeout does not guarantee cancellation of remote compute. Completion reloads current state and checks the attempt lease and 24-hour expiry before writing. Never remove the post-call reload.

Evidence expiry is fixed at creation. Reads and alarms delete expired storage. Successful jobs store the findings and time actually used at inference; stale/legacy drafts must not be used as current evidence. A new chat request regenerates a handoff within quota. Earlier fresh replies are bounded conversation context only.

## Rate limits

WorkspaceGate uses fixed clock-hour buckets: ten creation attempts, thirty chat attempts, across case IDs. Retries consume quota. A 429 returns Retry-After. Configure Access and edge request limiting for public deployment; GET/poll requests are not throttled by this limiter. Quotas limit writes, not total billing/account spend.

## Migration and rollback

Keep both v1 (EvidenceCase) and v2 (WorkspaceGate) migration history. Run deployment dry-run before staging. Preserve object class names on rollback. Older jobs without findings snapshots or the claims schema are treated as stale; no silent evidence conversion.

## Release checklist

Run CI, dry-run bundle, deploy in an authorized staging account, confirm real structured inference, refresh a case, ask a follow-up, verify citations, test private-window access with a reviewer token, validate expiry, inspect safe logs and cost alerts. Execute the 18-case real-model harness and retain actual outcomes. No live checklist item is claimed complete without evidence.

## Health

GET /health confirms the router only, not storage, quota service or AI availability. Production needs external availability monitoring, alert routing and a documented reviewer-token distribution/rotation process.
