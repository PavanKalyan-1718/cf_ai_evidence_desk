# Design decisions

## Durable Object rather than an additional queue/database stack

One object owns each case and its persistent job state. Alarms drive a bounded inference job and a pre-scheduled watchdog recovers an interrupted attempt. This minimizes cross-service coordination for a small reviewer workspace. Trade-off: this is not a global work queue; per-case ordering does not supply global quotas or multi-tenant isolation. Evidence is immutable so an in-flight draft cannot silently change its source revision.

## Exact identity before AI interpretation

The caller supplies a package URL and exact affected-version list. Code compares them to fresh inventory and emits match or unknown. The model does not determine exposure, parse version ranges or generate executable changes. Trade-off: deliberately incomplete matching has false unknowns, but does not turn absent coverage into a false claim of safety.

## Citation validation rather than trusting polished prose

Model replies are parsed and quotations checked against the immutable input. Invalid citations trigger bounded retries and then a visible failure. Trade-off: a real quotation may still be misinterpreted. Semantic entailment and remediation effectiveness need human review and independent testing.

### One canonical source representation

`evidenceSources` supplies the same source strings to the prompt and citation validator. Inventory is rendered as labeled text with the original field values; intake metadata explicitly records the requested package, affected versions and number of inventory records supplied. This makes absence of supplied inventory citable without fabricating a deployment record. These are deterministic renderings of immutable input, not model-generated evidence or time-dependent findings.

Live testing showed that copying compact JSON induced typographic quotation marks and invented excerpts. Labeled text avoids JSON punctuation copying while preserving strict, case-sensitive substring checks, meaningful value checks, and the 8-character quote minimum. No fuzzy matching, quote repair, silent fallback answer, or fabricated citation is used. An exact quote still does not prove the accompanying claim.

The request-specific structured-output schema further enumerates real source IDs and verbatim source excerpts. Excerpts are full records, labeled lines, or bounded chunks of long lines; none are paraphrased by code. The server independently checks source/quote pairing after inference, because an allowed quote paired with a different source must still fail. This constrains citation text, not the factual validity of a generated claim; human review remains essential.

## Single reviewer access rather than pretend enterprise auth

API access fails closed without a configured token of minimum length. Static assets contain no secrets. The token lives only in page memory and must be re-entered after reload. Trade-off: shared secrets do not provide individual attribution, revocation or tenant isolation. Cloudflare Access and explicit tenant identities are a deployment prerequisite for sensitive multi-user operation.
