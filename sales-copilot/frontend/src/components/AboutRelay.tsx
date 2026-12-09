import { useRef } from "react";
import { motion, useInView, useTransform } from "motion/react";
import {
  ArrowRight,
  ArrowUpRight,
  AudioLines,
  FileSearch,
  Fingerprint,
  ScanLine,
  ShieldCheck,
} from "lucide-react";
import { useStudioMotion } from "./StudioMotion";
import { usePointerDepth } from "../lib/usePointerDepth";
import ScrollReveal from "./ScrollReveal";

export default function AboutRelay({
  onStart,
  onSetup,
  busy,
}: {
  onStart: () => void;
  onSetup: () => void;
  busy: boolean;
}) {
  const host = useRef<HTMLElement>(null);
  const folio = useRef<HTMLDivElement>(null);
  const { x, y, bind } = usePointerDepth(folio);
  const rotateX = useTransform(y, [-1, 1], [5, -5]);
  const rotateY = useTransform(x, [-1, 1], [-7, 7]);
  const { enabled } = useStudioMotion();
  const visible = useInView(host, { once: true, margin: "250px" });
  return (
    <>
      <section
        ref={host}
        id="about-relay"
        className="about-relay"
        aria-labelledby="about-heading"
      >
        <div className="about-rule">
          <span>
            <Fingerprint size={15} /> About Relay
          </span>
          <AudioLines size={20} />
        </div>
        <div className="about-grid">
          <ScrollReveal className="about-copy" direction="left">
            <h2 id="about-heading">
              For the work before
              <br />
              the first hello.
            </h2>
            <p>
              There’s a company behind every contact. A team, a changing
              business, and a reason the timing might matter.
            </p>
            <p>
              Relay brings that context into view. We connect public evidence,
              company signals, and your customer profile in one research
              workspace—so you can approach the conversation with something
              useful to say.
            </p>
            <div className="about-signature">
              <span className="signature-mark">
                <AudioLines size={23} />
              </span>
              <div>
                <strong>Less guesswork. More understanding.</strong>
                <span>The idea behind Relay</span>
              </div>
            </div>
          </ScrollReveal>
          <ScrollReveal direction="right" delay={0.08} className="folio-reveal">
            <div
              ref={folio}
              {...bind}
              className="folio-stage"
              aria-hidden="true"
            >
              <div className="folio-orbits">
                <i />
                <i />
                <i />
              </div>
              {visible && (
                <motion.div
                  className="folio-depth"
                  style={
                    enabled
                      ? { rotateX, rotateY, transformPerspective: 1000 }
                      : {}
                  }
                >
                  <div className="folio-stack">
                    <div className="folio-sheet folio-back">
                      <span>Source material</span>
                      <FileSearch size={20} />
                      <i />
                      <i />
                      <i />
                    </div>
                    <div className="folio-sheet folio-middle">
                      <span>Connect the evidence</span>
                      <div className="folio-source-tags">
                        <b>S1</b>
                        <b>S2</b>
                        <b>S3</b>
                      </div>
                      <i />
                      <i />
                    </div>
                    <div className="folio-sheet folio-front">
                      <div className="folio-heading">
                        <AudioLines size={21} />
                        <span>Company brief</span>
                        <span className="folio-window-dots">•••</span>
                      </div>
                      <div className="folio-chart">
                        <svg viewBox="0 0 260 95" fill="none">
                          <path
                            className="folio-chart-grid"
                            d="M0 20H260M0 50H260M0 80H260"
                          />
                          <motion.path
                            d="M5 78C40 78 28 52 65 56S98 82 126 47S156 58 184 30S226 40 255 8"
                            initial={{ pathLength: enabled ? 0 : 1 }}
                            animate={{ pathLength: 1 }}
                            transition={{
                              duration: enabled ? 1.2 : 0,
                              ease: "easeOut",
                            }}
                          />
                          <circle cx="184" cy="30" r="5" />
                        </svg>
                        <span>A clearer picture emerges</span>
                      </div>
                      <div className="folio-lines">
                        <i />
                        <i />
                        <i />
                      </div>
                      <div className="folio-footer">
                        <ShieldCheck size={13} /> Ready for your judgment
                      </div>
                    </div>
                    <div className="folio-stamp">
                      <ShieldCheck size={17} />
                      <span>
                        Human perspective.
                        <br />
                        <strong>At the center.</strong>
                      </span>
                    </div>
                  </div>
                </motion.div>
              )}
            </div>
          </ScrollReveal>
        </div>
        <div className="about-principles">
          {[
            {
              icon: FileSearch,
              title: "A source behind the story.",
              text: "Inspect the material behind a recommendation. Keep evidence within reach.",
            },
            {
              icon: ScanLine,
              title: "Context before confidence.",
              text: "A hiring post is a clue. Weak evidence should lead to a quieter recommendation.",
            },
            {
              icon: Fingerprint,
              title: "Your voice. Your decision.",
              text: "Shape the opening, question the score, and review every message before it leaves.",
            },
          ].map(({ icon: Icon, title, text }, index) => (
            <ScrollReveal
              key={title}
              className={"about-principle principle-" + index}
              direction={index === 0 ? "left" : index === 2 ? "right" : "up"}
              delay={index * 0.08}
            >
              <Icon size={21} />
              <h3>{title}</h3>
              <p>{text}</p>
            </ScrollReveal>
          ))}
        </div>
      </section>
      <section className="closing-note" aria-labelledby="closing-heading">
        <div className="closing-art" aria-hidden="true">
          <i />
          <i />
          <i />
          <i />
          <i />
        </div>
        <ScrollReveal direction="left">
          <span>Context changes the conversation.</span>
          <h2 id="closing-heading">
            Make your next hello
            <br />
            worth their time.
          </h2>
          <p>Start with a company. Leave with a considered next move.</p>
        </ScrollReveal>
        <ScrollReveal
          direction="right"
          className="closing-actions"
          delay={0.08}
        >
          <button
            className="button closing-primary"
            onClick={onStart}
            disabled={busy}
          >
            Research another company <ArrowUpRight size={17} />
          </button>
          <button className="closing-secondary" onClick={onSetup}>
            Connect live research <ArrowRight size={15} />
          </button>
        </ScrollReveal>
      </section>
    </>
  );
}
