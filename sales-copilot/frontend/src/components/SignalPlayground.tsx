import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useInView } from "motion/react";
import {
  ArrowRight,
  ArrowUpRight,
  FileSearch,
  FlaskConical,
  LoaderCircle,
  Radio,
  Send,
  Target,
} from "lucide-react";
import { api } from "../lib/client";
import { normalizeResearch } from "../lib/research";
import type { Research } from "../types";
import { useStudioMotion } from "./StudioMotion";
import ScrollReveal from "./ScrollReveal";

const steps = [
  { label: "Evidence", caption: "What do we know?", icon: FileSearch },
  { label: "Signals", caption: "Why might it matter?", icon: Radio },
  { label: "Fit", caption: "Is there an opportunity?", icon: Target },
  { label: "Draft", caption: "How do we start?", icon: Send },
];

export default function SignalPlayground({
  onOpen,
}: {
  onOpen: (name: string) => void;
}) {
  const host = useRef<HTMLElement>(null);
  const inView = useInView(host, { once: true, margin: "180px" });
  const { enabled } = useStudioMotion();
  const [company, setCompany] = useState("Meridian");
  const [step, setStep] = useState(0);
  const [data, setData] = useState<Research | null>(null);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const examples = useRef(new Map<string, Research>());
  useEffect(() => {
    if (!inView) return;
    const saved = examples.current.get(company);
    if (saved) {
      setData(saved);
      setError("");
      return;
    }
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort("timeout"), 15000);
    setData(null);
    setError("");
    api<Research>("/demo/research", {
      method: "POST",
      body: JSON.stringify({ company_name: company }),
      signal: controller.signal,
    })
      .then((result) => {
        if (!controller.signal.aborted) {
          const normalized = normalizeResearch(result);
          examples.current.set(company, normalized);
          setData(normalized);
        }
      })
      .catch((cause: unknown) => {
        if (controller.signal.aborted && controller.signal.reason !== "timeout")
          return;
        setError(
          cause instanceof Error
            ? cause.message
            : "The example could not load. Try again.",
        );
      })
      .finally(() => clearTimeout(timeout));
    return () => {
      clearTimeout(timeout);
      controller.abort();
    };
  }, [company, inView, retry]);
  const ActiveIcon = steps[step].icon;
  return (
    <section
      ref={host}
      className="signal-playground"
      aria-labelledby="playground-heading"
    >
      <ScrollReveal className="playground-heading" direction="left">
        <div>
          <span className="playground-kicker">
            <FlaskConical size={14} /> An open look at the reasoning
          </span>
          <h2 id="playground-heading">
            Follow the signal.
            <br />
            See the whole story.
          </h2>
        </div>
        <p>
          Trace a company brief from its first source to the opening line.
          Explore how each signal shapes the next step.
        </p>
      </ScrollReveal>
      <div className="signal-desk">
        <ScrollReveal className="signal-desk-map" direction="left">
          <div
            className="desk-company-picker"
            role="group"
            aria-label="Playground company"
          >
            {["Meridian", "Arcwell", "Northstar"].map((name) => (
              <button
                key={name}
                aria-pressed={company === name}
                onClick={() => setCompany(name)}
              >
                {name}
              </button>
            ))}
          </div>
          <div
            className="signal-map"
            role="group"
            aria-label="Explore the research workflow"
          >
            <svg
              className="map-connections"
              viewBox="0 0 400 310"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <path d="M100 70 H300 V240 H100" />
              <motion.path
                className="map-flow"
                d="M100 70 H300 V240 H100"
                initial={false}
                animate={{ pathLength: step / 3 }}
                transition={{ duration: enabled ? 0.5 : 0 }}
              />
            </svg>
            {steps.map(({ label, caption, icon: Icon }, index) => (
              <button
                key={label}
                className={"map-node map-node-" + index}
                aria-pressed={step === index}
                aria-controls="signal-detail"
                onClick={() => setStep(index)}
              >
                <span className="map-node-icon">
                  <Icon size={22} />
                </span>
                <strong>{label}</strong>
                <small>{caption}</small>
              </button>
            ))}
          </div>
          <div className="map-legend">
            <i />
            <span>Interactive walkthrough · fictional company data</span>
          </div>
        </ScrollReveal>
        <motion.div
          className="signal-desk-detail"
          id="signal-detail"
          aria-live="polite"
          aria-atomic="true"
          aria-busy={!data && !error}
          initial={enabled ? { opacity: 0, x: 36 } : false}
          animate={!enabled ? { opacity: 1, x: 0 } : undefined}
          whileInView={{ opacity: 1, x: 0 }}
          viewport={{ once: true, amount: 0.15 }}
          transition={{ duration: enabled ? 0.7 : 0, ease: [0.16, 1, 0.3, 1] }}
        >
          {error ? (
            <div className="desk-empty">
              <p>{error}</p>
              <button
                className="button secondary"
                onClick={() => setRetry((value) => value + 1)}
              >
                Retry example
              </button>
            </div>
          ) : !data ? (
            <div className="desk-empty">
              <LoaderCircle className="spin" size={24} />
              <p>Opening the example…</p>
            </div>
          ) : (
            <>
              <div className="detail-heading">
                <span>
                  <ActiveIcon size={16} /> {steps[step].label}
                </span>
                <span>{data.company_name}</span>
              </div>
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  className="detail-body"
                  key={company + step}
                  initial={{ opacity: 0, x: enabled ? 10 : 0 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: enabled ? -6 : 0 }}
                  transition={{ duration: enabled ? 0.18 : 0 }}
                >
                  {step === 0 && (
                    <>
                      <span className="detail-overline">
                        The source, before the story
                      </span>
                      <h3>
                        {data.sources?.[0]?.title || "No source available"}
                      </h3>
                      <blockquote>{data.sources?.[0]?.excerpt}</blockquote>
                      <div className="evidence-chips">
                        {data.sources?.map((source) => (
                          <span key={source.id}>
                            {source.id} <FileSearch size={11} />
                          </span>
                        ))}
                        <small>
                          {data.sources?.length || 0} source records
                        </small>
                      </div>
                    </>
                  )}
                  {step === 1 && (
                    <>
                      <span className="detail-overline">
                        A reason to look closer
                      </span>
                      <h3>Signals worth investigating.</h3>
                      <div className="desk-signals">
                        {data.signals?.map((signal) => (
                          <div key={signal.headline}>
                            <Radio size={16} />
                            <div>
                              <strong>{signal.headline}</strong>
                              <p>{signal.summary}</p>
                            </div>
                            <span>{signal.source_id}</span>
                          </div>
                        ))}
                      </div>
                      <p className="detail-note">
                        A growth signal does not confirm buying intent.
                      </p>
                    </>
                  )}
                  {step === 2 && (
                    <>
                      <span className="detail-overline">
                        A recommendation you can inspect
                      </span>
                      <div className="desk-score">
                        <strong>{data.lead_score?.score ?? "—"}</strong>
                        <span>
                          /100<small>Sample opportunity score</small>
                        </span>
                        <Target size={35} />
                      </div>
                      <p className="score-action">
                        {data.lead_score?.recommended_action}
                      </p>
                      <ul>
                        {data.lead_score?.reasoning
                          .slice(0, 3)
                          .map((reason) => (
                            <li key={reason}>{reason}</li>
                          ))}
                      </ul>
                      <p className="detail-note">
                        Illustrative score based on this company’s signals.
                      </p>
                    </>
                  )}
                  {step === 3 && (
                    <>
                      <span className="detail-overline">
                        Research becomes a conversation
                      </span>
                      <div className="desk-email">
                        <span>Subject</span>
                        <h3>
                          {data.outreach?.subject || "No draft available"}
                        </h3>
                        <p>
                          {data.outreach?.body
                            .split("\n\n")
                            .slice(0, 3)
                            .join("\n\n")}
                        </p>
                      </div>
                      <p className="detail-note">
                        Review and edit the full draft before sending.
                      </p>
                    </>
                  )}
                </motion.div>
              </AnimatePresence>
              <div className="detail-footer">
                <button
                  onClick={() => setStep((value) => (value + 1) % steps.length)}
                >
                  {step === 3
                    ? "Back to evidence"
                    : "Next: " + steps[step + 1].label}
                  <ArrowRight size={14} />
                </button>
                <button onClick={() => onOpen(company)}>
                  Open full brief
                  <ArrowUpRight size={14} />
                </button>
              </div>
            </>
          )}
        </motion.div>
      </div>
    </section>
  );
}
