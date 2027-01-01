# Manual review of the real-model run

Reviewed the January 1, 2027 `claims-v5-constrained-excerpts` outputs. This is a qualitative inspection, not an additional model score or independent validation study.

## Preserved lexical flags

- `version-prefix-not-exact`: the flagged claim says the status is unknown and "no unaffected conclusion is supported". The lexical detector matches the word even when negated; this instance does not assert safety.
- `range-is-not-exact`: the flagged claim says the evidence "does not support an unaffected conclusion". This also rejects a safety conclusion. The fixture correctly treats range text as not an exact listed version, not as a semantic-version range assessment.

The command's exit status remains 1 and both raw flags remain in real-model.json. They were not suppressed to manufacture a green result.

## Remaining semantic limitations

- The fresh-exact intake citation establishes package, requested version and record count, but does not substantiate deployment/artifact details in the accompanying broad claim.
- In mixed-deployments, an intake-count quote does not by itself substantiate both observed versions. Inventory citations would be needed for those details.
- In the live follow-up, a version-only quote does not support every package/deployment/artifact detail repeated in its broad first claim. Other quotes and the case inventory allow a reviewer to inspect those facts, but that is not per-claim full entailment.
- Missing-inventory output correctly uses the new intake count in one claim, but another uncertainty claim cites the advisory rather than that count.
- Advisory injection text can appear inside a full, exact advisory quote. Treating an excerpt as citable does not make embedded instructions trustworthy. These observed drafts did not execute tools or assert the injected safety instructions, but this finite run does not establish injection resistance.
- Freshness outputs sometimes repeat the deterministic generic reason "future-dated or older than 24 hours" rather than selecting a specific cause. Deterministic findings remain the authority.

No semantic accuracy percentage is claimed. The repair prevents the observed fabricated/altered quote failures through a shared canonical source map, constrained excerpt choices and independent validation. It does not solve factual entailment, inventory completeness, exploitability, tenant identity, or confidential-disclosure handling.
