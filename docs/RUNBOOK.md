# Operations and failure recovery

## Model unavailable or citations invalid

Jobs persist pending/running state, use a pre-scheduled watchdog and attempt inference at most three times. Errors deliberately avoid provider response bodies or secrets. The UI shows failure instead of a fabricated answer. Inspect the case audit trail. Restore provider access or use a new request key after resolving the failure; there is a ten-request lifetime cap per case.

## Object eviction during inference

The watchdog alarm is written before the provider call. A subsequent alarm can resume the running job. Provider requests may repeat; there is no exactly-once billing claim. Inference timeout is 25 seconds and does not guarantee cancellation of provider compute. The watchdog is 90 seconds. Fresh findings are recomputed on reads so previously fresh inventory ages into unknown.

## Retention

24-hour expiry is fixed at creation; chat activity does not extend it. The next read or scheduled cleanup deletes expired state. Case evidence cannot be edited; create a new case for revisions. There is no long-term evidence archive in this implementation.

## Before exposing an endpoint

Run CI, dry-run the bundle, deploy to a dedicated staging account, configure Access and request quotas, use synthetic evidence, validate real inference and citations, reload cases, simulate model failure, confirm expiry and monitor billing. Record deployment ID and model configuration. Do not claim this checklist was executed unless you actually execute and retain evidence.

## Health

GET /health verifies the Worker router only, not AI availability or case storage. Audit entries provide job outcomes without raw provider errors. Production monitoring, cost alerting and an external availability probe remain required.
