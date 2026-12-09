import { describe, expect, it } from "vitest";
import { normalizeResearch } from "./research";

describe("research response boundary", () => {
  it("preserves valid evidence and derives check counts from actual checks", () => {
    const result = normalizeResearch({
      company_name: "Meridian",
      source_mode: "demo",
      lead_score: { score: 87, reasoning: ["Funding evidence [S1]"] },
      sources: [
        {
          id: "S1",
          title: "Company brief",
          excerpt: "A fictional example",
          is_demo: true,
        },
      ],
      quality: {
        passed: 99,
        total: 100,
        checks: [{ name: "Summary", passed: true, detail: "Present" }],
      },
    });
    expect(result.lead_score?.score).toBe(87);
    expect(result.sources?.[0].excerpt).toBe("A fictional example");
    expect(result.quality).toMatchObject({
      passed: 1,
      total: 1,
      source_count: 1,
    });
    expect(result.source_mode).toBe("demo");
  });
  it("keeps partial legacy results usable without fabricating scores or drafts", () => {
    const result = normalizeResearch({
      company_name: "Example",
      lead_score: { score: 400, reasoning: null },
      signals: [null, { headline: "Hiring update" }],
      sources: { unexpected: true },
      outreach: { body: null },
      tool_trace: [null, { tool: "search", result: {} }],
    });
    expect(result.lead_score).toBeNull();
    expect(result.outreach).toBeNull();
    expect(result.sources).toEqual([]);
    expect(result.signals?.[0].signal_type).toBe("other");
    expect(result.tool_trace?.[0].result).toBe("");
  });
  it("rejects a missing company and bounds untrusted collections", () => {
    expect(() => normalizeResearch(null)).toThrow("incomplete result");
    expect(() => normalizeResearch({ company_name: {} })).toThrow(
      "incomplete result",
    );
    expect(
      normalizeResearch({
        company_name: "Example",
        signals: Array(1000).fill({ headline: "Example signal" }),
      }).signals,
    ).toHaveLength(100);
  });
});
