# Real-model evaluation status

## Latest verified run

Executed January 1, 2027 with authorized Cloudflare credentials and explicit cost confirmation, using `@cf/meta/llama-3.3-70b-instruct-fp8-fast` and `claims-v5-constrained-excerpts`.

- [Real-model report](real-model.json): **18/18 schema/citation checks passed; zero bad_citation failures**.
- Two lexical review flags remain (`version-prefix-not-exact`, `range-is-not-exact`). The evaluator intentionally exited 1 because flags require review, even with all contract checks passing. Both flagged statements explicitly reject an unaffected conclusion; the raw flags are preserved.
- [Deployed answer and follow-up](live-smoke.json): both completed on the first inference attempt in the same case, with exact validated source quotes. The first successful answer was eligible for the bounded follow-up context. Runtime regression tests separately verify that context is supplied and never becomes evidence.
- TypeScript and **56 tests** passed, including source rendering, constrained-excerpt generation, wrong-source rejection, short/field-name-only/reformatted quote rejection, concurrency, expiry and follow-up regressions.
- A clean `npm ci` reports zero vulnerabilities after pinning the compatible development-only transitive `ws` dependency to 8.23.4.
- Deployment: [Evidence Desk](https://cf-ai-evidence-desk.cf-ai-evidence-desk.workers.dev), version `7be11a14-d34e-4b5d-bcf8-78135175befc`.

**This is contract success, not an accuracy score.** Manual inspection still found overly broad claims with partial supporting quotes. See [manual review](MANUAL-REVIEW.md). Use synthetic evidence only; do not make real incident decisions from these drafts. Private-window reviewer access and private token distribution are not certified by this API smoke check.

## Preserved run history

| Version                        | Contract result                 | Artifacts                                                                                  |
| ------------------------------ | ------------------------------- | ------------------------------------------------------------------------------------------ |
| claims-v2                      | 2/18, 16 bad_citation failures  | [evaluation](real-model-claims-v2.json), [failed conversation](live-smoke-claims-v2.json)  |
| claims-v3-source-map           | 2/18, 16 bad_citation failures  | [evaluation](real-model-claims-v3.json), [partial conversation](live-smoke-claims-v3.json) |
| claims-v4-labeled-sources      | 4/18, 14 bad_citation failures  | [evaluation](real-model-claims-v4.json), [partial conversation](live-smoke-claims-v4.json) |
| claims-v5-constrained-excerpts | 18/18, two lexical review flags | [evaluation](real-model.json), [successful conversation](live-smoke.json)                  |

No fixture was dropped, failed result relabeled, or citation fuzzily repaired. Earlier deployment TLS failures, the first deployed citation failure and the local Worker/remote AI failure are also retained in this directory. The initial private `.dev.vars` token-overriding-test-token failure was fixed with an explicit synthetic Miniflare binding; tests run with the private development secret still present.
