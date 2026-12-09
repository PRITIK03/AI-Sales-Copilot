import type { ReactNode } from "react";
import { motion } from "motion/react";
import { useStudioMotion } from "./StudioMotion";

export default function ScrollReveal({
  children,
  className,
  direction = "up",
  delay = 0,
}: {
  children: ReactNode;
  className?: string;
  direction?: "left" | "right" | "up";
  delay?: number;
}) {
  const { enabled } = useStudioMotion();
  const rest = { opacity: 1, x: 0, y: 0 };
  return (
    <motion.div
      className={className}
      initial={
        enabled
          ? {
              opacity: 0,
              x: direction === "left" ? -20 : direction === "right" ? 20 : 0,
              y: direction === "up" ? 16 : 6,
            }
          : false
      }
      animate={!enabled ? rest : undefined}
      whileInView={rest}
      viewport={{ once: true, amount: 0.16 }}
      transition={{
        duration: enabled ? 0.45 : 0,
        delay: enabled ? delay : 0,
        ease: [0.16, 1, 0.3, 1],
      }}
    >
      {children}
    </motion.div>
  );
}
