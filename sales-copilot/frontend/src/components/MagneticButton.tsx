import { useRef, type ButtonHTMLAttributes } from "react";
import { motion, useSpring } from "motion/react";
import { useStudioMotion } from "./StudioMotion";

// A restrained take on SmoothUI's magnetic interaction pattern, implemented
// here without a registry dependency. Disabled on touch and reduced motion.
export default function MagneticButton({
  children,
  className,
  disabled,
  onClick,
  type = "button",
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement>) {
  const ref = useRef<HTMLDivElement>(null);
  const { enabled } = useStudioMotion();
  const x = useSpring(0, { stiffness: 280, damping: 22 });
  const y = useSpring(0, { stiffness: 280, damping: 22 });
  return (
    <motion.div
      ref={ref}
      className="magnetic-wrap"
      style={enabled ? { x, y } : {}}
      onPointerMove={(e) => {
        if (disabled || !enabled || e.pointerType !== "mouse" || !ref.current)
          return;
        const box = ref.current.getBoundingClientRect();
        x.set((e.clientX - box.left - box.width / 2) * 0.07);
        y.set((e.clientY - box.top - box.height / 2) * 0.12);
      }}
      onPointerLeave={() => {
        x.set(0);
        y.set(0);
      }}
    >
      <button
        {...rest}
        type={type}
        className={className}
        disabled={disabled}
        onClick={onClick}
      >
        {children}
      </button>
    </motion.div>
  );
}
