import { useRef } from "react";
import { motion, useTransform } from "motion/react";
import { ArrowUpRight, AudioLines, Command, Plus } from "lucide-react";
import { useStudioMotion } from "./StudioMotion";
import type { Prospect } from "../types";
import { usePointerDepth } from "../lib/usePointerDepth";
import ProspectArtwork from "./ProspectArtwork";

export default function ProspectCard({
  prospect,
  index,
  onSelect,
}: {
  prospect: Prospect;
  index: number;
  onSelect: () => void;
}) {
  const { enabled } = useStudioMotion();
  const ref = useRef<HTMLDivElement>(null);
  const { x, y, lift, bind } = usePointerDepth(ref);
  const rx = useTransform(y, [-1, 1], [3.5, -3.5]);
  const ry = useTransform(x, [-1, 1], [-4.5, 4.5]);
  const artX = useTransform(x, [-1, 1], [-9, 9]);
  const artY = useTransform(y, [-1, 1], [-6, 6]);
  const shineX = useTransform(x, [-1, 1], [-65, 65]);
  const shineY = useTransform(y, [-1, 1], [-45, 45]);
  const Icon = index === 0 ? AudioLines : index === 1 ? Command : Plus;
  return (
    <motion.div
      ref={ref}
      className="prospect-frame"
      {...bind}
      initial={enabled ? { opacity: 0, x: (index - 1) * 28, y: 24 } : false}
      whileInView={{ opacity: 1, x: 0, y: 0 }}
      viewport={{ once: true, amount: 0.12 }}
      transition={{
        duration: enabled ? 0.42 : 0,
        delay: enabled ? index * 0.05 : 0,
        ease: [0.16, 1, 0.3, 1],
      }}
    >
      <motion.button
        type="button"
        className={"prospect-card studio-prospect prospect-" + index}
        onClick={onSelect}
        style={enabled ? { y: lift } : {}}
      >
        <div className="prospect-art" aria-hidden="true">
          <span className="art-caption">
            {index === 0
              ? "Building momentum"
              : index === 1
                ? "Finding a new angle"
                : "Reading between the lines"}
          </span>
          <span className="art-orbit" />
          <motion.div
            className="prospect-art-depth"
            style={
              enabled
                ? {
                    x: artX,
                    y: artY,
                    rotateX: rx,
                    rotateY: ry,
                    transformPerspective: 800,
                  }
                : {}
            }
          >
            <ProspectArtwork index={index} />
          </motion.div>
          <motion.span
            className="prospect-shine"
            aria-hidden="true"
            style={enabled ? { x: shineX, y: shineY } : {}}
          />
          <ArrowUpRight className="card-arrow" size={19} />
        </div>
        <div className="prospect-copy">
          <div className="prospect-name">
            <span className={"company-mark " + prospect.color}>
              <Icon size={20} />
            </span>
            <h3>{prospect.company_name}</h3>
          </div>
          <p>{prospect.description}</p>
          <div className="prospect-meta">
            <span>{prospect.industry}</span>
            <span>{prospect.employees} people</span>
          </div>
        </div>
        <div className="prospect-bottom">
          <span>
            <i
              className={
                "tiny-dot " + (prospect.base_score < 50 ? "orange" : "")
              }
            />
            {prospect.base_score >= 80
              ? "Funding + hiring"
              : prospect.base_score >= 60
                ? "Product + hiring"
                : "Limited signals"}
          </span>
          <span>
            Open brief <ArrowUpRight size={13} />
          </span>
        </div>
      </motion.button>
    </motion.div>
  );
}
