import { useEffect, useMemo, useRef, useState } from "react";
import { motion } from "motion/react";
import {
  ArrowUpRight,
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  Download,
  ExternalLink,
  FileText,
  FlaskConical,
  Layers3,
  Radio,
  Mail,
  Send,
  ShieldCheck,
  ThumbsDown,
  ThumbsUp,
} from "lucide-react";
import { api, downloadText, safeUrl } from "../lib/client";
import type { Research } from "../types";
import { normalizeResearch } from "../lib/research";
import { useStudioMotion } from "./StudioMotion";

const tabs = ["Brief", "Evidence", "Outreach", "Run details"] as const;
type Tab = (typeof tabs)[number];
export default function Report({
  result: rawResult,
  integrations,
  notify,
}: {
  result: Research;
  integrations: { email: boolean; crm: boolean };
  notify: (message: string) => void;
}) {
  const result = useMemo(() => normalizeResearch(rawResult), [rawResult]);
  const { enabled } = useStudioMotion();
  const sourceRefs = useRef(new Map<string, HTMLDetailsElement>());
  const panel = useRef<HTMLDivElement>(null);
  const [selectedSource, setSelectedSource] = useState("");
  const [tab, setTab] = useState<Tab>("Brief");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [rating, setRating] = useState<"up" | "down" | null>(null);
  const [busy, setBusy] = useState(false);
  const [showSend, setShowSend] = useState(false);
  const [recipient, setRecipient] = useState("");
  const [approved, setApproved] = useState(false);
  const demo = result.source_mode === "demo";
  const inspectSource = (id: string) => {
    setSelectedSource(id);
    setTab("Evidence");
  };
  useEffect(() => {
    if (tab !== "Evidence" || !selectedSource) return;
    const frame = requestAnimationFrame(() => {
      const source = sourceRefs.current.get(selectedSource);
      if (!source) return;
      source.open = true;
      source.scrollIntoView({
        block: "center",
        behavior: enabled ? "smooth" : "instant",
      });
      source.querySelector("summary")?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [tab, selectedSource, enabled]);
  useEffect(() => {
    setSubject(result.outreach?.subject || "");
    setBody(result.outreach?.body || "");
    setRating(null);
    setTab("Brief");
    setApproved(false);
    setShowSend(false);
    setSelectedSource("");
  }, [result]);
  const score = result.lead_score?.score;
  const quality = result.quality;
  const exportBrief = () => {
    const content = [
      "# " + result.company_name + " · research brief",
      demo
        ? "> Fictional demo fixture. No live research was performed."
        : "> AI-generated research. Verify claims before use.",
      "",
      result.summary || "No summary available.",
      "",
      "## Qualification",
      "Score: " + (score ?? "Unavailable"),
      ...(result.lead_score?.reasoning || []).map((x) => "- " + x),
      "",
      "## Evidence",
      ...(result.sources || []).map(
        (s) =>
          "[" +
          s.id +
          "] " +
          s.title +
          (safeUrl(s.url) ? "\n" + s.url : " (fictional fixture)") +
          "\n" +
          s.excerpt,
      ),
      "",
      "## Outreach draft",
      "Subject: " + subject,
      "",
      body,
    ].join("\n");
    downloadText(
      result.company_name.replace(/[^a-z0-9-]/gi, "_") + "-brief.md",
      content,
      "text/markdown",
    );
    notify("Research brief downloaded.");
  };
  async function feedback(value: "up" | "down") {
    setBusy(true);
    try {
      if (!demo)
        await api("/outreach/feedback", {
          method: "POST",
          body: JSON.stringify({
            run_id: result.id,
            company_name: result.company_name,
            rating: value,
          }),
        });
      setRating(value);
      notify(
        demo
          ? "Feedback recorded for this demo session."
          : "Feedback saved for review.",
      );
    } catch (error) {
      notify(
        error instanceof Error ? error.message : "Feedback could not be saved.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function sendEmail(e: React.FormEvent) {
    e.preventDefault();
    if (!approved || demo) return;
    setBusy(true);
    try {
      await api("/outreach/send", {
        method: "POST",
        body: JSON.stringify({
          to: recipient,
          subject,
          body,
          company_name: result.company_name,
          run_id: result.id,
        }),
      });
      setShowSend(false);
      setApproved(false);
      notify("Email sent to " + recipient + ".");
    } catch (error) {
      notify(
        error instanceof Error ? error.message : "Email could not be sent.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function pushCRM() {
    setBusy(true);
    try {
      await api("/crm/push", {
        method: "POST",
        body: JSON.stringify({
          company_name: result.company_name,
          run_id: result.id,
        }),
      });
      notify("Research added to HubSpot.");
    } catch (error) {
      notify(error instanceof Error ? error.message : "CRM update failed.");
    } finally {
      setBusy(false);
    }
  }
  const citeText = (text: string) =>
    text.split(/(\[S\d+\])/g).map((part, index) =>
      /^\[S\d+\]$/.test(part) ? (
        <button
          className="citation"
          key={index}
          onClick={() => inspectSource(part.slice(1, -1))}
          aria-label={"View source " + part}
        >
          {part}
        </button>
      ) : (
        part
      ),
    );
  return (
    <motion.section
      className="report premium-report"
      aria-label="Research result"
      initial={enabled ? { opacity: 0, y: 10 } : false}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: enabled ? 0.24 : 0 }}
    >
      <div className="report-edition">
        <span>
          <FileText size={13} /> The research brief
        </span>
        <span>Prepared for your review</span>
      </div>
      <div className="report-top">
        <div className="company-heading">
          <div className="company-mark blue">
            {result.company_name.slice(0, 1)}
          </div>
          <div>
            <div className="inline">
              <h2>{result.company_name}</h2>
              <span
                className={"badge " + (demo ? "badge-neutral" : "badge-green")}
              >
                {demo
                  ? "Sample report"
                  : result.cache_hit
                    ? "Cached research"
                    : "Live research"}
              </span>
            </div>
            <p>
              {[
                result.industry,
                result.region,
                result.employees ? result.employees + " people" : "",
              ]
                .filter(Boolean)
                .join(" / ") || "Company intelligence brief"}
            </p>
          </div>
        </div>
        <button className="button secondary small" onClick={exportBrief}>
          <Download size={15} /> Export brief
        </button>
      </div>
      <div className="research-receipt" aria-label="Research overview">
        <div>
          <ShieldCheck size={16} />
          <span>
            <strong>{result.sources?.length || 0}</strong> source records
          </span>
        </div>
        <div>
          <Radio size={16} />
          <span>
            <strong>{result.signals?.length || 0}</strong> company signals
          </span>
        </div>
        <div>
          <Mail size={16} />
          <span>
            {result.outreach ? "Editable outreach" : "No outreach draft"}
          </span>
        </div>
        <div>
          <FileText size={16} />
          <span>
            {demo
              ? "Ready to explore"
              : result.cache_hit
                ? "Matching cached brief"
                : "Live provider research"}
          </span>
        </div>
      </div>
      {demo && (
        <div className="demo-note">
          <FlaskConical size={14} /> Sample report with fictional company data.
        </div>
      )}
      {result.error && (
        <div className="notice warning" role="alert">
          {result.error}
        </div>
      )}
      <div
        className="report-tabs"
        role="tablist"
        aria-label="Research sections"
      >
        {tabs.map((label, index) => (
          <button
            id={"tab-" + index}
            role="tab"
            aria-selected={tab === label}
            aria-controls="report-panel"
            tabIndex={tab === label ? 0 : -1}
            key={label}
            className={tab === label ? "active" : ""}
            onClick={() => setTab(label)}
            onKeyDown={(e) => {
              if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
                e.preventDefault();
                const next =
                  (index + (e.key === "ArrowRight" ? 1 : -1) + tabs.length) %
                  tabs.length;
                setTab(tabs[next]);
                document.getElementById("tab-" + next)?.focus();
              }
            }}
          >
            {label}
            {label === "Evidence" && <span>{result.sources?.length || 0}</span>}
            {tab === label && (
              <motion.i
                className="report-tab-marker"
                layoutId="report-tab-marker"
                transition={{ duration: enabled ? 0.18 : 0 }}
              />
            )}
          </button>
        ))}
      </div>
      <motion.div
        ref={panel}
        key={tab}
        initial={enabled ? { opacity: 0, y: 5 } : false}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: enabled ? 0.16 : 0 }}
        id="report-panel"
        role="tabpanel"
        aria-labelledby={"tab-" + tabs.indexOf(tab)}
        tabIndex={0}
        className="report-panel"
      >
        {tab === "Brief" && (
          <div className="brief-grid">
            <div>
              <div className="section-caption">
                <FileText size={16} />
                <h3>The company, in context</h3>
              </div>
              <div className="summary">
                {(
                  result.summary ||
                  "The research did not produce a summary. Try again or select another company."
                )
                  .split("\n")
                  .filter(Boolean)
                  .map((p, i) => (
                    <p key={i}>{citeText(p)}</p>
                  ))}
              </div>
              <div className="signals-heading">
                <h3>What changed</h3>
                <span>{result.signals?.length || 0} signals</span>
              </div>
              <div className="signals">
                {result.signals?.length ? (
                  result.signals.map((s, i) => (
                    <motion.div
                      className="signal-row"
                      key={i}
                      initial={enabled ? { opacity: 0, x: -8 } : false}
                      whileInView={{ opacity: 1, x: 0 }}
                      viewport={{ once: true }}
                      transition={{
                        duration: enabled ? 0.25 : 0,
                        delay: enabled ? Math.min(i * 0.04, 0.2) : 0,
                      }}
                    >
                      <span
                        className={
                          "signal-icon " +
                          (s.signal_type === "funding" ? "orange" : "blue")
                        }
                      >
                        <ArrowUpRight size={17} />
                      </span>
                      <div>
                        <span className="signal-kind">
                          {s.signal_type.replaceAll("_", " ")}
                        </span>
                        <h4>{s.headline}</h4>
                        <p>
                          {s.summary ||
                            "Review the original source to verify this signal."}
                        </p>
                      </div>
                      {s.source_id && (
                        <button
                          className="citation"
                          onClick={() => inspectSource(s.source_id!)}
                        >
                          {s.source_id}
                        </button>
                      )}
                    </motion.div>
                  ))
                ) : (
                  <p className="muted">
                    No buying signals were identified. Avoid assuming purchase
                    intent.
                  </p>
                )}
              </div>
            </div>
            <aside className="score-panel">
              <div className="section-caption">
                <Layers3 size={16} />
                <h3>Opportunity fit</h3>
              </div>
              <div className="score-display">
                <svg viewBox="0 0 120 120" aria-hidden="true">
                  <circle className="score-track" cx="60" cy="60" r="49" />
                  <motion.circle
                    className="score-fill"
                    cx="60"
                    cy="60"
                    r="49"
                    strokeDasharray="307.9 307.9"
                    initial={{
                      strokeDashoffset: enabled
                        ? 307.9
                        : 307.9 * (1 - (score ?? 0) / 100),
                    }}
                    whileInView={{
                      strokeDashoffset: 307.9 * (1 - (score ?? 0) / 100),
                    }}
                    viewport={{ once: true }}
                    transition={{
                      duration: enabled ? 0.8 : 0,
                      ease: "easeOut",
                    }}
                  />
                </svg>
                <div>
                  <strong>{score ?? "—"}</strong>
                  <span>out of 100</span>
                </div>
              </div>
              <span
                className={
                  "badge " +
                  (score !== undefined && score >= 75
                    ? "badge-green"
                    : "badge-neutral")
                }
              >
                {score === undefined
                  ? "Not scored"
                  : score >= 75
                    ? "Worth a conversation"
                    : score >= 60
                      ? "Explore the fit"
                      : "Keep on your radar"}
              </span>
              <p className="score-disclaimer">
                {demo
                  ? "Illustrative rule-based score."
                  : "Model assessment, not a purchase probability."}
              </p>
              <ul className="reason-list">
                {result.lead_score?.reasoning.map((r, i) => (
                  <li key={i}>
                    <Check size={14} />
                    <span>{citeText(r)}</span>
                  </li>
                ))}
              </ul>
              {result.lead_score?.icp_fit && (
                <p className="fit-note">{result.lead_score.icp_fit}</p>
              )}
              <button
                className="button secondary full"
                onClick={() => setTab("Outreach")}
              >
                Review outreach <ArrowUpRight size={16} />
              </button>
            </aside>
          </div>
        )}
        {tab === "Evidence" && (
          <div className="evidence-panel">
            <div className="section-caption">
              <ShieldCheck size={18} />
              <div>
                <h3>See what the research is based on</h3>
                <p className="muted">
                  Open the original material behind the recommendation.
                </p>
              </div>
            </div>
            {result.sources?.length ? (
              result.sources.map((source) => (
                <details
                  className="source-item"
                  key={source.id}
                  open
                  data-selected={selectedSource === source.id}
                  ref={(node) => {
                    if (node) sourceRefs.current.set(source.id, node);
                    else sourceRefs.current.delete(source.id);
                  }}
                >
                  <summary>
                    <span className="source-id">{source.id}</span>
                    <div>
                      <strong>{source.title}</strong>
                      <small>
                        {source.kind}
                        {source.is_demo ? " / example source" : ""}
                      </small>
                    </div>
                    <ChevronDown size={16} />
                  </summary>
                  <div className="source-content">
                    <p>
                      {source.excerpt ||
                        "No excerpt retained; open the source to review."}
                    </p>
                    {safeUrl(source.url) && (
                      <a
                        href={safeUrl(source.url)}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        Open original source <ExternalLink size={13} />
                      </a>
                    )}
                  </div>
                </details>
              ))
            ) : (
              <div className="empty-state">
                <FileText />
                <h3>No source records available</h3>
                <p>
                  This run predates evidence capture, or the providers returned
                  no sources. Run fresh research before using its claims.
                </p>
              </div>
            )}
          </div>
        )}
        {tab === "Outreach" && (
          <div className="outreach-grid">
            <div className="draft-editor">
              <div className="section-caption">
                <Mail size={18} />
                <h3>A starting point for a real conversation</h3>
              </div>
              {result.outreach ? (
                <>
                  <label className="field-label" htmlFor="email-subject">
                    Subject
                  </label>
                  <input
                    id="email-subject"
                    value={subject}
                    maxLength={500}
                    onChange={(e) => {
                      setSubject(e.target.value);
                      setApproved(false);
                    }}
                  />
                  <label className="field-label" htmlFor="email-body">
                    Draft
                  </label>
                  <textarea
                    id="email-body"
                    className="draft-body"
                    value={body}
                    maxLength={50000}
                    onChange={(e) => {
                      setBody(e.target.value);
                      setApproved(false);
                    }}
                    rows={12}
                  />
                  <div className="draft-actions">
                    <button
                      className="button secondary small"
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(
                            "Subject: " + subject + "\n\n" + body,
                          );
                          notify("Outreach copied.");
                        } catch {
                          notify(
                            "Clipboard is unavailable. Select the draft and copy it manually.",
                          );
                        }
                      }}
                    >
                      <Copy size={15} /> Copy draft
                    </button>
                    <button
                      className="button ghost small"
                      onClick={() => {
                        downloadText(
                          result.company_name + "-outreach.txt",
                          "Subject: " + subject + "\n\n" + body,
                        );
                        notify("Draft downloaded.");
                      }}
                    >
                      <Download size={15} /> Download
                    </button>
                    {!demo && integrations.email && (
                      <button
                        className="button primary small"
                        onClick={() => setShowSend((v) => !v)}
                      >
                        <Send size={14} /> Prepare to send
                      </button>
                    )}
                  </div>
                  {showSend && (
                    <form className="send-form" onSubmit={sendEmail}>
                      <label className="field-label" htmlFor="recipient">
                        Recipient email
                      </label>
                      <input
                        type="email"
                        id="recipient"
                        value={recipient}
                        required
                        onChange={(e) => {
                          setRecipient(e.target.value);
                          setApproved(false);
                        }}
                      />
                      <label className="check-label">
                        <input
                          type="checkbox"
                          checked={approved}
                          onChange={(e) => setApproved(e.target.checked)}
                        />{" "}
                        I reviewed the recipient, claims, and edited draft.
                      </label>
                      <button
                        disabled={
                          !approved || busy || !subject.trim() || !body.trim()
                        }
                        className="button primary"
                      >
                        {busy ? "Sending…" : "Send approved email"}
                      </button>
                    </form>
                  )}
                </>
              ) : (
                <p className="notice">
                  No outreach draft was produced. Retry research before
                  composing outreach.
                </p>
              )}
            </div>
            <aside className="review-notes">
              <span className="review-symbol">
                <ShieldCheck size={24} />
              </span>
              <h3>You have the final word.</h3>
              <p>
                Review the sources and make the opening your own before sending.
              </p>
              <div className="review-divider" />
              <h4>Is this draft useful?</h4>
              <p>Help us understand what works for your team.</p>
              <div className="feedback-actions">
                <button
                  aria-pressed={rating === "up"}
                  disabled={busy || !!rating || !result.outreach}
                  className="button secondary small"
                  onClick={() => feedback("up")}
                >
                  <ThumbsUp size={15} /> Yes
                </button>
                <button
                  aria-pressed={rating === "down"}
                  disabled={busy || !!rating || !result.outreach}
                  className="button secondary small"
                  onClick={() => feedback("down")}
                >
                  <ThumbsDown size={15} /> Needs work
                </button>
              </div>
              <small>
                {demo
                  ? "Sample feedback stays in this tab."
                  : integrations.email
                    ? "Ready to send after your approval."
                    : "Connect email in workspace setup to send."}
              </small>
              {!demo && integrations.crm && (
                <button
                  className="button secondary full"
                  disabled={busy}
                  onClick={pushCRM}
                >
                  Add to HubSpot <ExternalLink size={14} />
                </button>
              )}
            </aside>
          </div>
        )}
        {tab === "Run details" && (
          <div className="run-details">
            <div>
              <div className="section-caption">
                <CheckCircle2 size={18} />
                <h3>Output checks</h3>
                <span className="badge badge-green">
                  {quality?.passed ?? 0}/{quality?.total ?? 0} passed
                </span>
              </div>
              <p className="muted">
                Coverage and structure checks. Review the sources to verify
                claims.
              </p>
              {quality?.checks?.map((check) => (
                <div className="check-row" key={check.name}>
                  <span className={check.passed ? "check-pass" : "check-fail"}>
                    {check.passed ? <Check size={15} /> : "!"}
                  </span>
                  <div>
                    <strong>{check.name}</strong>
                    <p>{check.detail}</p>
                  </div>
                </div>
              ))}
            </div>
            <div>
              <h3>Execution trace</h3>
              <dl className="run-metadata">
                <div>
                  <dt>Mode</dt>
                  <dd>
                    {demo ? "Sample walkthrough" : result.mode || "Agent"}
                  </dd>
                </div>
                <div>
                  <dt>Cache</dt>
                  <dd>{result.cache_hit ? "Hit" : "Not used"}</dd>
                </div>
                <div>
                  <dt>Pipeline duration</dt>
                  <dd>
                    {demo
                      ? "Not applicable"
                      : result.duration_ms != null
                        ? (result.duration_ms / 1000).toFixed(2) + " s"
                        : "Not recorded"}
                  </dd>
                </div>
              </dl>
              {result.tool_trace?.length ? (
                result.tool_trace.map((step, i) => (
                  <div className="trace-row" key={i}>
                    <i className={"tiny-dot " + (step.ok ? "" : "orange")} />
                    <div>
                      <strong>{step.tool.replaceAll("_", " ")}</strong>
                      <p>{step.result}</p>
                    </div>
                  </div>
                ))
              ) : (
                <p className="muted">
                  No tool trace was retained for this run.
                </p>
              )}
            </div>
          </div>
        )}
      </motion.div>
      <div className="report-next-move">
        <div>
          <span>Your next move</span>
          <h3>Turn understanding into action.</h3>
          <p>
            Verify the evidence, make the draft yours, or take the brief with
            you.
          </p>
        </div>
        <div className="report-next-actions">
          <button
            onClick={() => {
              setTab("Evidence");
              requestAnimationFrame(() =>
                panel.current?.scrollIntoView({
                  block: "start",
                  behavior: enabled ? "smooth" : "instant",
                }),
              );
            }}
          >
            <ShieldCheck size={17} />
            <span>Inspect evidence</span>
            <ArrowUpRight size={14} />
          </button>
          <button
            disabled={!result.outreach}
            onClick={() => {
              setTab("Outreach");
              requestAnimationFrame(() =>
                panel.current?.scrollIntoView({
                  block: "start",
                  behavior: enabled ? "smooth" : "instant",
                }),
              );
            }}
          >
            <Mail size={17} />
            <span>Personalize outreach</span>
            <ArrowUpRight size={14} />
          </button>
          <button onClick={exportBrief}>
            <Download size={17} />
            <span>Download report</span>
            <ArrowUpRight size={14} />
          </button>
        </div>
      </div>
      <div className="report-footer">
        <ShieldCheck size={13} />
        <span>Evidence first. Human review before outreach.</span>
        <span>{result.sources?.length || 0} sources retained</span>
      </div>
    </motion.section>
  );
}
