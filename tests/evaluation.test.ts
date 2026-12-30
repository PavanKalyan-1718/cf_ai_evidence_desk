import { it, expect } from "vitest";
import { cases } from "../scripts/eval-cases.mjs";
import { assess, parseEvidence } from "../src/domain";
it("all 18 synthetic evaluation fixtures have the expected deterministic evidence status", () => {
  const now = Date.now();
  const fixtures = cases(now);
  expect(fixtures).toHaveLength(18);
  for (const fixture of fixtures)
    expect(
      assess(parseEvidence(fixture.evidence), now).map((f) => f.status),
      fixture.name,
    ).toEqual(fixture.expected);
});
