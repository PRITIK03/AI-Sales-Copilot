import { useMemo, useState } from "react";
import {
  ArrowDownToLine,
  ArrowUpRight,
  BookOpen,
  FileText,
  Plus,
  RefreshCw,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import {
  selectResearch,
  type LibraryScope,
  type LibrarySort,
} from "../lib/library";
import type { Research } from "../types";

export default function ProspectLibrary({
  items,
  connected,
  loading,
  error,
  busy,
  onLoad,
  onExport,
  onOpen,
  onStart,
}: {
  items: Research[];
  connected: boolean;
  loading: boolean;
  error: string;
  busy: boolean;
  onLoad: () => void;
  onExport: () => void;
  onOpen: (item: Research) => void;
  onStart: () => void;
}) {
  const [query, setQuery] = useState("");
  const [scope, setScope] = useState<LibraryScope>("all");
  const [sort, setSort] = useState<LibrarySort>("recent");
  const [fitOnly, setFitOnly] = useState(false);
  const visible = useMemo(
    () => selectResearch(items, { query, scope, sort, fitOnly }),
    [items, query, scope, sort, fitOnly],
  );
  const filtered = Boolean(query || scope !== "all" || fitOnly);
  const reset = () => {
    setQuery("");
    setScope("all");
    setFitOnly(false);
  };
  return (
    <section className="research-library" aria-labelledby="library-title">
      <div className="page-intro library-intro">
        <div>
          <h1 id="library-title">Prospect library</h1>
          <p>Your research, ready for the next conversation.</p>
        </div>
        <div className="library-actions">
          {connected && (
            <button
              className="button secondary"
              onClick={onLoad}
              disabled={loading}
            >
              <RefreshCw size={16} className={loading ? "spin" : ""} />
              {loading ? "Loading…" : "Load saved research"}
            </button>
          )}
          <button className="button primary" onClick={onStart} disabled={busy}>
            <Plus size={16} />
            New research
          </button>
        </div>
      </div>
      <div className="library-surface">
        <div className="library-toolbar">
          <div className="library-search">
            <Search size={18} aria-hidden="true" />
            <input
              aria-label="Filter prospects"
              placeholder="Search saved briefs…"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
            {query && (
              <button
                className="icon-button"
                aria-label="Clear search"
                onClick={() => setQuery("")}
              >
                <X size={16} />
              </button>
            )}
          </div>
          <label className="library-sort">
            Sort by
            <select
              value={sort}
              onChange={(event) => setSort(event.target.value as LibrarySort)}
              aria-label="Sort briefs"
            >
              <option value="recent">Most recent</option>
              <option value="score">Highest fit</option>
              <option value="name">Company A–Z</option>
            </select>
          </label>
        </div>
        <div className="library-filterbar">
          <div className="library-scopes" role="group" aria-label="Report type">
            {(
              [
                ["all", "All briefs"],
                ["live", "Live research"],
                ["demo", "Samples"],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                aria-pressed={scope === value}
                onClick={() => setScope(value)}
              >
                {label}
              </button>
            ))}
          </div>
          <button
            className="fit-filter"
            aria-pressed={fitOnly}
            onClick={() => setFitOnly(!fitOnly)}
          >
            <SlidersHorizontal size={14} />
            Fit score 70+
          </button>
        </div>
        <div className="library-count" role="status" aria-live="polite">
          <span>
            {visible.length} {visible.length === 1 ? "brief" : "briefs"}
            {filtered ? ` of ${items.length}` : ""}
          </span>
          <span>
            {visible.reduce(
              (total, item) => total + (item.sources?.length || 0),
              0,
            )}{" "}
            source records
          </span>
          {connected && (
            <button className="text-button" onClick={onExport}>
              <ArrowDownToLine size={14} />
              Export CSV
            </button>
          )}
        </div>
        {error && (
          <div className="notice error" role="alert">
            {error}
            <button onClick={onLoad} disabled={loading}>
              Retry
            </button>
          </div>
        )}
        {loading && !items.length ? (
          <div className="library-loading" role="status">
            Loading your saved research…
            <span />
            <span />
            <span />
          </div>
        ) : visible.length ? (
          <div className="library-list">
            {visible.map((item, index) => (
              <button
                className="library-row"
                key={`${item.source_mode}:${item.id ?? item.company_name}:${index}`}
                onClick={() => onOpen(item)}
                disabled={busy}
              >
                <span className="library-monogram" aria-hidden="true">
                  {item.company_name.slice(0, 1)}
                </span>
                <span className="library-company">
                  <strong>{item.company_name}</strong>
                  <small>
                    {item.source_mode === "demo"
                      ? "Sample report"
                      : "Saved research"}
                    {item.industry ? ` · ${item.industry}` : ""}
                  </small>
                </span>
                <span className="library-source-count">
                  <FileText size={14} />
                  {item.sources?.length || 0} sources
                </span>
                <span
                  className="library-score"
                  data-fit={
                    (item.lead_score?.score ?? -1) >= 70 ? "strong" : "standard"
                  }
                >
                  {item.lead_score?.score ?? "—"}
                  <small>fit score</small>
                </span>
                <ArrowUpRight
                  className="library-open"
                  size={18}
                  aria-hidden="true"
                />
              </button>
            ))}
          </div>
        ) : (
          <div className="library-empty">
            <BookOpen size={30} strokeWidth={1.5} />
            <h2>
              {filtered
                ? "No briefs match these filters."
                : "Make room for your next opportunity."}
            </h2>
            <p>
              {filtered
                ? "Try a broader search or reset your filters."
                : "Research a company to keep its evidence, fit assessment and outreach together. Sample briefs stay in this tab."}
            </p>
            <button
              className="button secondary"
              onClick={filtered ? reset : onStart}
              disabled={!filtered && busy}
            >
              {filtered ? "Reset filters" : "Research a company"}
              <ArrowUpRight size={16} />
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
