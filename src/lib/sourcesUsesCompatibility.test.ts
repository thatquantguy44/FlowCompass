import { describe, expect, it } from "vitest";
import vectors from "../../contracts/sources_uses/fixtures/compatibility-vectors.json";
import { compatibilityDecision } from "./sourcesUsesCompatibility";
describe("SXU effective compatibility and cross-language equivalence", () => {
  it.each(vectors)("matches the shared vector %#", ({ input, expected }) => {
    expect(compatibilityDecision(input)).toEqual(expected);
  });
  it("never derives authority from matching entity names or absent rules", () => {
    expect(compatibilityDecision({ source_currency: "USD", use_currency: "USD", source_entity: "A", use_entity: "A", status: undefined }).allowed).toBe(false);
  });
});
