import type { Research } from "../types";

type RecordValue = Record<string, unknown>;
const record = (value: unknown): RecordValue =>
  value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as RecordValue)
    : {};
const text = (value: unknown, fallback = "") =>
  typeof value === "string" ? value : fallback;
const rows = (value: unknown) =>
  Array.isArray(value) ? value.slice(0, 100).map(record) : [];
const strings = (value: unknown) =>
  Array.isArray(value)
    ? value
        .filter((item): item is string => typeof item === "string")
        .slice(0, 100)
    : [];
const number = (value: unknown) =>
  typeof value === "number" && Number.isFinite(value) ? value : undefined;

// Older saved runs and partial provider output can omit optional sections.
// Normalize at the UI boundary so missing fields become useful empty states.
export function normalizeResearch(value: unknown): Research {
  const item = record(value);
  const company = text(item.company_name).trim();
  if (!company)
    throw new Error("The server returned an incomplete result. Please retry.");
  const lead = record(item.lead_score);
  const score = number(lead.score);
  const outreach = record(item.outreach);
  const quality = record(item.quality);
  const checks = rows(quality.checks)
    .filter((check) => text(check.name))
    .map((check) => ({
      name: text(check.name),
      passed: check.passed === true,
      detail: text(check.detail),
    }));
  const sources = rows(item.sources)
    .filter((source) => text(source.id) && text(source.title))
    .map((source) => ({
      id: text(source.id),
      title: text(source.title),
      url: text(source.url) || null,
      kind: text(source.kind, "source"),
      excerpt: text(source.excerpt),
      published_at: text(source.published_at) || undefined,
      is_demo: source.is_demo === true,
    }));
  return {
    company_name: company,
    id: number(item.id),
    summary: text(item.summary) || null,
    source_mode: item.source_mode === "demo" ? "demo" : "live",
    mode: text(item.mode),
    domain: text(item.domain),
    industry: text(item.industry),
    region: text(item.region),
    employees: text(item.employees),
    lead_score:
      score !== undefined && score >= 0 && score <= 100
        ? {
            score,
            reasoning: strings(lead.reasoning),
            recommended_action: text(lead.recommended_action),
            icp_fit: text(lead.icp_fit) || null,
          }
        : null,
    outreach:
      text(outreach.subject) || text(outreach.body)
        ? {
            subject: text(outreach.subject),
            body: text(outreach.body),
            tone: text(outreach.tone),
          }
        : null,
    sources,
    signals: rows(item.signals)
      .filter((signal) => text(signal.headline))
      .map((signal) => ({
        headline: text(signal.headline),
        signal_type: text(signal.signal_type, "other"),
        summary: text(signal.summary),
        source_id: text(signal.source_id) || undefined,
        source_url: text(signal.source_url) || undefined,
        date: text(signal.date) || undefined,
      })),
    quality: {
      checks,
      passed: checks.filter((check) => check.passed).length,
      total: checks.length,
      source_count: sources.length,
      method: text(quality.method, "unavailable"),
      factuality_verified: quality.factuality_verified === true,
    },
    duration_ms: number(item.duration_ms),
    created_at: text(item.created_at),
    cache_hit: item.cache_hit === true,
    error: text(item.error) || null,
    clarify_candidates: strings(item.clarify_candidates),
    tool_trace: rows(item.tool_trace)
      .filter((step) => text(step.tool))
      .map((step) => ({
        tool: text(step.tool),
        ok: step.ok === true,
        result: text(step.result),
      })),
  };
}
