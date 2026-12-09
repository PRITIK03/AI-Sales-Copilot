import { lazy, Suspense, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowUpRight,
  Fingerprint,
  Play,
  Radio,
  ScanLine,
  Send,
  Sparkles,
} from "lucide-react";
import MagneticButton from "./MagneticButton";
import { useStudioMotion } from "./StudioMotion";

const SignalScene = lazy(() => import("./SignalScene"));
const lenses = [
  {
    name: "Evidence",
    icon: ScanLine,
    title: "Start with something you can point to.",
    detail:
      "Connect company announcements, hiring activity, and source material.",
  },
  {
    name: "Opportunity",
    icon: Radio,
    title: "Find the signal that matters to you.",
    detail:
      "Read buying signals in the context of your ideal customer. A signal is a clue, never a guarantee.",
  },
  {
    name: "Outreach",
    icon: Send,
    title: "Give the conversation a reason to happen.",
    detail:
      "Turn the research into an editable opening. You decide what gets sent.",
  },
];

export default function StudioHero({
  onPlay,
  onResearch,
  disabled,
}: {
  onPlay: () => void;
  onResearch: () => void;
  disabled: boolean;
}) {
  const { enabled } = useStudioMotion();
  const [lens, setLens] = useState(0);
  return (
    <section
      className="studio-hero"
      aria-label="Evidence-led research"
      data-lens={lens}
    >
      <div className="hero-grain" aria-hidden="true" />
      <div className="hero-orbit-field" aria-hidden="true">
        <i />
        <i />
        <i />
        <i />
      </div>
      <div className="studio-hero-top">
        <span>
          <Fingerprint size={16} /> Your edge is in the details.
        </span>
        <span className="studio-edition">
          <i /> The research studio
        </span>
      </div>
      <div className="studio-hero-body">
        <div className="studio-hero-copy">
          <motion.h1
            initial={enabled ? { opacity: 0, y: 22 } : false}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
          >
            A little signal.
            <br />A real connection.
          </motion.h1>
          <motion.p
            initial={enabled ? { opacity: 0, y: 16 } : false}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: enabled ? 0.12 : 0 }}
          >
            Find the story behind the company.
            <br />
            Make your next conversation count.
          </motion.p>
          <div className="studio-hero-actions">
            <MagneticButton
              className="button studio-play"
              onClick={onResearch}
              disabled={disabled}
            >
              <span className="play-disc">
                <ScanLine size={15} />
              </span>{" "}
              Start researching <ArrowUpRight size={17} />
            </MagneticButton>
            <button
              className="hero-explore"
              onClick={onPlay}
              disabled={disabled}
            >
              <Play size={13} /> Try a sample
            </button>
          </div>
          <div className="hero-proof">
            <Sparkles size={13} /> Evidence first. Your judgment, always.
          </div>
        </div>
        <div className="studio-sculpture">
          <Suspense
            fallback={
              <div className="scene-loading scene-fallback">
                <i />
                <i />
                <i />
              </div>
            }
          >
            <SignalScene lens={lens} onLensChange={setLens} />
          </Suspense>
        </div>
      </div>
      <div className="hero-lens-bar">
        <div className="lens-controls" role="group" aria-label="Research lens">
          {lenses.map(({ name, icon: Icon }, index) => (
            <button
              key={name}
              aria-label={"Explore " + name.toLowerCase()}
              aria-pressed={lens === index}
              onClick={() => setLens(index)}
            >
              {lens === index && (
                <motion.span
                  className="lens-selected"
                  layoutId="hero-lens"
                  transition={{ type: "spring", stiffness: 380, damping: 35 }}
                />
              )}
              <Icon size={15} />
              <span>{name}</span>
            </button>
          ))}
        </div>
        <div className="lens-caption" aria-live="polite" aria-atomic="true">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={lens}
              initial={{ opacity: 0, y: enabled ? 6 : 0 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: enabled ? 0.18 : 0 }}
            >
              <strong>{lenses[lens].title}</strong>
              <p>{lenses[lens].detail}</p>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}
