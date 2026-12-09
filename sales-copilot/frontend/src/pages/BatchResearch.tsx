import {
  ArrowUpRight,
  Check,
  CircleAlert,
  Layers3,
  LoaderCircle,
} from "lucide-react";
import { normalizeResearch } from "../lib/research";
import type { BatchController } from "../lib/useBatchResearch";
import type { Research } from "../types";
import "./operations.css";

export default function BatchResearch({
  batch,
  connected,
  ready,
  onSetup,
  onOpen,
}: {
  batch: BatchController;
  connected: boolean;
  ready: boolean;
  onSetup: () => void;
  onOpen: (report: Research) => void;
}) {
  const { jobs, parsed } = batch;
  const completed = jobs.filter((job) => job.status === "done").length;
  const failed = jobs.filter((job) => job.status === "error").length;
  const finished = jobs.length - batch.active;
  return (
    <>
      <div className="page-intro">
        <div>
          <div className="eyebrow">A shortlist, thoughtfully researched</div>
          <h1>Batch research</h1>
          <p>
            Build your shortlist. Follow the evidence, one company at a time.
          </p>
        </div>
        <span className="badge badge-neutral">Live workspace feature</span>
      </div>
      <div className="batch-grid">
        <section className="panel shortlist-panel">
          <div className="section-title">
            <h2>Build your shortlist</h2>
            <span
              className="shortlist-count"
              aria-label={`${parsed.companies.length} of 50 companies`}
            >
              {parsed.companies.length}
              <span> / 50</span>
            </span>
          </div>
          <p className="muted">
            Paste company names separated by lines or commas.
          </p>
          <form onSubmit={batch.queue}>
            <label htmlFor="batch-companies" className="field-label">
              Company names
            </label>
            <textarea
              id="batch-companies"
              rows={8}
              value={batch.text}
              onChange={(event) => batch.setText(event.target.value)}
              placeholder={"Company one\nCompany two\nCompany three"}
              maxLength={10000}
              aria-describedby="shortlist-hint"
              aria-invalid={!!parsed.error}
              disabled={batch.busy || batch.active > 0}
            />
            <div
              className="shortlist-hint"
              id="shortlist-hint"
              aria-live="polite"
            >
              {parsed.error ? (
                <span className="input-error">{parsed.error}</span>
              ) : parsed.duplicates ? (
                <span>
                  <Check size={14} /> {parsed.duplicates} duplicate{" "}
                  {parsed.duplicates === 1 ? "name" : "names"} removed
                </span>
              ) : (
                <span>
                  <Check size={14} /> Duplicate names are removed automatically
                </span>
              )}
            </div>
            {!!parsed.companies.length && (
              <div className="shortlist-preview" aria-label="Shortlist preview">
                {parsed.companies.slice(0, 5).map((company) => (
                  <span key={company}>{company}</span>
                ))}
                {parsed.companies.length > 5 && (
                  <span>+{parsed.companies.length - 5} more</span>
                )}
              </div>
            )}
            <p className="muted">
              Uses live provider credits and your current ideal customer
              profile. Review each brief before taking action.
            </p>
            <button
              className="button primary"
              disabled={
                !ready ||
                batch.busy ||
                batch.active > 0 ||
                !parsed.companies.length ||
                !!parsed.error
              }
            >
              {batch.busy ? (
                <LoaderCircle className="spin" size={16} />
              ) : (
                <Layers3 size={16} />
              )}
              {batch.busy
                ? "Queuing…"
                : batch.active > 0
                  ? "Research in progress"
                  : "Queue research"}
            </button>
            {!connected && (
              <button className="text-button" type="button" onClick={onSetup}>
                Connect your workspace to begin <ArrowUpRight size={13} />
              </button>
            )}
            {connected && !ready && (
              <p className="setting-note">
                Add research providers on your server to enable batch research.
              </p>
            )}
          </form>
        </section>
        <section className="panel queue-panel" aria-label="Research queue">
          <div className="section-title">
            <h2>Research queue</h2>
            <span className="badge badge-neutral">{jobs.length} jobs</span>
          </div>
          {!!jobs.length && (
            <div className="queue-summary">
              <div className="queue-metrics">
                <span>
                  <strong>{completed}</strong> ready
                </span>
                <span>
                  <strong>{batch.active}</strong> in progress
                </span>
                <span>
                  <strong>{failed}</strong> failed
                </span>
              </div>
              <div
                className="queue-track"
                role="progressbar"
                aria-label="Batch progress"
                aria-valuemin={0}
                aria-valuemax={jobs.length}
                aria-valuenow={finished}
                aria-valuetext={`${finished} of ${jobs.length} jobs finished`}
              >
                <span
                  style={{ transform: `scaleX(${finished / jobs.length})` }}
                />
              </div>
            </div>
          )}
          {batch.error && (
            <div className="notice error" role="alert">
              {batch.error}
              {!!jobs.length && (
                <button onClick={batch.retry}>Retry status check</button>
              )}
            </div>
          )}
          {jobs.length ? (
            <ol className="queue-list">
              {jobs.map((job, index) => (
                <li className="job-row" data-status={job.status} key={job.id}>
                  <span className="job-index" aria-hidden="true">
                    {job.status === "done" ? (
                      <Check size={15} />
                    ) : job.status === "error" ? (
                      <CircleAlert size={15} />
                    ) : (
                      String(index + 1).padStart(2, "0")
                    )}
                  </span>
                  <div className="job-description">
                    <strong>{job.company_name}</strong>
                    <small>
                      {job.error ||
                        (job.status === "pending"
                          ? "Waiting to start"
                          : job.status === "running"
                            ? "Gathering evidence"
                            : job.status)}
                    </small>
                  </div>
                  {job.result?.summary ? (
                    <button
                      className="button secondary small"
                      onClick={() => {
                        try {
                          onOpen(normalizeResearch(job.result));
                        } catch {
                          batch.setError(
                            "This job returned an incomplete brief. Run fresh research for this company.",
                          );
                        }
                      }}
                    >
                      Open brief <ArrowUpRight size={13} />
                    </button>
                  ) : ["pending", "running"].includes(job.status) ? (
                    <LoaderCircle className="spin" size={16} />
                  ) : (
                    <span className="badge badge-neutral">{job.status}</span>
                  )}
                </li>
              ))}
            </ol>
          ) : (
            <div className="empty-state compact queue-empty">
              <div className="queue-empty-art" aria-hidden="true">
                <i />
                <i />
                <i />
                <Layers3 size={28} />
              </div>
              <h3>Your queue is clear</h3>
              <p>
                Add your shortlist to start building a library of researched
                companies.
              </p>
            </div>
          )}
        </section>
      </div>
    </>
  );
}
