import {
  Activity,
  ArrowUpRight,
  Check,
  CheckCircle2,
  FlaskConical,
  LoaderCircle,
  Play,
  ShieldCheck,
  Workflow,
  X,
} from "lucide-react";
import { referenceCases, type QualityController } from "../lib/useQualityLab";
import type { Research } from "../types";
import "./operations.css";

export default function QualityLab({
  lab,
  available,
  onOpen,
}: {
  lab: QualityController;
  available: boolean;
  onOpen: (report: Research) => void;
}) {
  return (
    <>
      <div className="page-intro">
        <div>
          <div className="eyebrow">Make quality visible</div>
          <h1>Quality lab</h1>
          <p>Inspect source coverage, scoring, and outreach quality.</p>
        </div>
        <button
          className="button primary"
          disabled={lab.busy || !available}
          onClick={lab.run}
        >
          {lab.busy ? (
            <LoaderCircle className="spin" size={15} />
          ) : (
            <Play size={15} />
          )}{" "}
          Run sample checks
        </button>
      </div>
      <div className="lab-banner">
        <span className="lab-icon">
          <FlaskConical size={30} />
        </span>
        <div>
          <h2>Trust is something you can inspect.</h2>
          <p>
            Check output completeness across three fictional scenarios. These
            checks assess structure, not factual accuracy.
          </p>
        </div>
        <span className="badge badge-blue">3 reference cases</span>
      </div>
      <div className="lab-run-status" role="status" aria-live="polite">
        {lab.busy
          ? `Checking reference cases · ${lab.reports.length} of 3 ready`
          : lab.reports.length
            ? `${lab.reports.length} of 3 reference cases ready to inspect`
            : "Three scenarios. The same quality standard."}
      </div>
      {lab.error && (
        <p className="notice error" role="alert">
          {lab.error}
        </p>
      )}
      <div className="lab-grid">
        {referenceCases.map(({ name, description }, index) => {
          const report = lab.reports.find((item) => item.company_name === name);
          const passed =
            !!report?.quality && report.quality.passed === report.quality.total;
          return (
            <section
              className="panel lab-card"
              key={name}
              data-complete={!!report}
            >
              <span className="case-number">Case 0{index + 1}</span>
              <h2>{name}</h2>
              <p className="muted">{description}</p>
              <div className="lab-result">
                {report ? (
                  <>
                    {passed ? (
                      <CheckCircle2 size={22} />
                    ) : (
                      <Activity size={22} />
                    )}
                    <strong>
                      {report.quality?.passed ?? 0}/{report.quality?.total ?? 0}
                    </strong>
                    <span>completeness checks passed</span>
                  </>
                ) : (
                  <>
                    {lab.busy ? (
                      <LoaderCircle size={22} className="spin" />
                    ) : (
                      <Activity size={22} />
                    )}
                    <span>
                      {lab.busy
                        ? "Checking…"
                        : lab.error
                          ? "Check unavailable"
                          : "Ready to run"}
                    </span>
                  </>
                )}
              </div>
              {report?.quality?.checks.map((check) => (
                <div className="mini-check" key={check.name}>
                  {check.passed ? <Check size={13} /> : <X size={13} />}
                  {check.name}
                </div>
              ))}
              {report && (
                <button className="text-button" onClick={() => onOpen(report)}>
                  Inspect this result <ArrowUpRight size={14} />
                </button>
              )}
            </section>
          );
        })}
      </div>
      <section className="panel methodology">
        <h2>How research is checked</h2>
        <div>
          <article>
            <ShieldCheck size={21} />
            <h3>Evidence you can review</h3>
            <p>
              Inspect retained excerpts and original sources. Check that each
              buying signal supports the recommendation.
            </p>
          </article>
          <article>
            <Workflow size={21} />
            <h3>Consistent structure</h3>
            <p>
              Review source coverage, the research brief, fit reasoning, and
              outreach completeness in every result.
            </p>
          </article>
          <article>
            <Activity size={21} />
            <h3>A record of each run</h3>
            <p>
              See runtime, cache use, tool results, and failures. Completeness
              checks help review a brief; they do not verify its claims.
            </p>
          </article>
        </div>
      </section>
    </>
  );
}
