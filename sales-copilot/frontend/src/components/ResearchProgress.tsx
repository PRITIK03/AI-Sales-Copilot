import { AudioLines, Check, LoaderCircle } from "lucide-react";
import type { StreamEvent } from "../lib/streaming";

const stageNames: Record<string, string> = {
  start: "Preparing the research",
  research_node: "Collecting company evidence",
  react_agent_node: "Selecting and running research tools",
  scrape_node: "Reading source material",
  classify_signals_node: "Identifying buying signals",
  summarize_node: "Writing the research brief",
  score_node: "Assessing opportunity fit",
  outreach_node: "Drafting a conversation starter",
  degraded: "Using the fallback research pipeline",
  cache_hit: "Loading matching cached research",
};
const steps = [
  {
    label: "Research",
    events: ["research_node", "react_agent_node", "cache_hit"],
  },
  { label: "Signals", events: ["classify_signals_node"] },
  { label: "Brief", events: ["summarize_node"] },
  { label: "Fit", events: ["score_node"] },
  { label: "Outreach", events: ["outreach_node"] },
];

export default function ResearchProgress({
  demo,
  company,
  stages,
}: {
  demo: boolean;
  company: string;
  stages: StreamEvent[];
}) {
  const completed = new Set(stages.map((event) => event.stage));
  return (
    <div className="research-progress" role="status" aria-live="polite">
      <div className="progress-heading">
        <span className="loading-emblem">
          <AudioLines size={23} />
        </span>
        <div>
          <strong>
            {demo ? "Opening the sample brief" : "Researching " + company}
          </strong>
          <p>
            {stageNames[stages.at(-1)?.stage || "start"] ||
              "Processing research"}
          </p>
        </div>
        <LoaderCircle className="spin" size={20} />
      </div>
      <div className="progress-stages">
        {steps.map(({ label, events }, index) => {
          const done = events.some((stage) => completed.has(stage));
          return (
            <span key={label} className={done ? "done" : ""}>
              <i>{done ? <Check size={11} /> : index + 1}</i>
              {label}
            </span>
          );
        })}
      </div>
      {!demo && (
        <small>
          Progress reflects server events. Provider calls can take a minute.
        </small>
      )}
    </div>
  );
}
