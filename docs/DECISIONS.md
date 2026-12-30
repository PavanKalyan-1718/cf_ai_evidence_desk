# Design decisions

## Durable Object rather than an additional queue/database stack

One object owns each case and its persistent job state. Alarms drive a bounded inference job and a pre-scheduled watchdog recovers an interrupted attempt. This minimizes cross-service coordination for a small reviewer workspace. Trade-off: this is not a global work queue; per-case ordering does not supply global quotas or multi-tenant isolation. Evidence is immutable so an in-flight draft cannot silently change its source revision.

## Exact identity before AI interpretation

The caller supplies a package URL and exact affected-version list. Code compares them to fresh inventory and emits match or unknown. The model does not determine exposure, parse version ranges or generate executable changes. Trade-off: deliberately incomplete matching has false unknowns, but does not turn absent coverage into a false claim of safety.

## Citation validation rather than trusting polished prose

Model replies are parsed and quotations checked against the immutable input. Invalid citations trigger bounded retries and then a visible failure. Trade-off: a real quotation may still be misinterpreted. Semantic entailment and remediation effectiveness need human review and independent testing.

## Single reviewer access rather than pretend enterprise auth

API access fails closed without a configured token of minimum length. Static assets contain no secrets. The token lives only in page memory and must be re-entered after reload. Trade-off: shared secrets do not provide individual attribution, revocation or tenant isolation. Cloudflare Access and explicit tenant identities are a deployment prerequisite for sensitive multi-user operation.
