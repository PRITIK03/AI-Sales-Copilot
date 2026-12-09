import { describe, expect, it } from "vitest";
import { selectResearch } from "./library";
import type { Research } from "../types";

const report = (
  company_name: string,
  score?: number,
  extra: Partial<Research> = {},
): Research => ({
  company_name,
  source_mode: "demo",
  ...(score === undefined
    ? {}
    : {
        lead_score: {
          score,
          reasoning: [],
          recommended_action: "Review evidence",
        },
      }),
  ...extra,
});
const items = [
  report("Northstar", 42, { industry: "Logistics", region: "North America" }),
  report("Meridian", 84),
  report("Arcwell", undefined, {
    source_mode: "live",
    domain: "arcwell.example",
  }),
];
describe("research library selection", () => {
  it("matches combined company metadata and trims whitespace", () => {
    expect(
      selectResearch(items, { query: " north   logistics " }).map(
        (x) => x.company_name,
      ),
    ).toEqual(["Northstar"]);
    expect(
      selectResearch(items, { query: "ARCWELL.EXAMPLE" })[0].company_name,
    ).toBe("Arcwell");
  });
  it("combines report type and fit filters without treating an absent score as a match", () => {
    expect(selectResearch(items, { scope: "live", fitOnly: true })).toEqual([]);
    expect(
      selectResearch(items, { fitOnly: true }).map((x) => x.company_name),
    ).toEqual(["Meridian"]);
  });
  it("sorts numeric scores with missing scores last and leaves input order intact", () => {
    expect(
      selectResearch(items, { sort: "score" }).map((x) => x.company_name),
    ).toEqual(["Meridian", "Northstar", "Arcwell"]);
    expect(items[0].company_name).toBe("Northstar");
    expect(selectResearch(items, { sort: "name" })[0].company_name).toBe(
      "Arcwell",
    );
  });
  it("keeps undated briefs stable and handles malformed timestamps", () => {
    const dated = [
      ...items,
      report("Dated", 65, { created_at: "2026-12-09T09:00:00Z" }),
      report("Invalid", 55, { created_at: "not-a-date" }),
    ];
    expect(selectResearch(dated).map((x) => x.company_name)).toEqual([
      "Dated",
      "Northstar",
      "Meridian",
      "Arcwell",
      "Invalid",
    ]);
  });
});
