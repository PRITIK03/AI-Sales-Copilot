import { expect, it } from "vitest";
import { parseCompanies } from "./companies";

it("deduplicates mixed delimiters and casing without merging different companies", () => {
  expect(
    parseCompanies("  Acme,acme\n ACME \nAcme Health,\nNorthstar "),
  ).toEqual({
    companies: ["Acme", "Acme Health", "Northstar"],
    duplicates: 2,
    error: "",
  });
});
it("validates company count after deduplication and preserves overlong input for correction", () => {
  expect(parseCompanies(Array(51).fill("Acme").join(",")).error).toBe("");
  expect(
    parseCompanies(
      Array.from({ length: 51 }, (_, i) => `Company ${i}`).join(","),
    ).error,
  ).toContain("50");
  expect(parseCompanies("x".repeat(201)).error).toContain("200");
});
