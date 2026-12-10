import { useEffect, useRef } from "react";

export default function StudioAtmosphere({ active, motionEnabled }: { active: boolean; motionEnabled: boolean }) {
  const bar = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let frame = 0;
    let distance = 0;
    const pieces = Array.from(field.current?.querySelectorAll<HTMLElement>(".signal-piece") ?? []);
    const paint = () => {
      frame = 0;
      const progress = distance ? Math.min(1, Math.max(0, window.scrollY / distance)) : 0;
      if (bar.current)
        bar.current.style.transform = `scaleX(${progress})`;
      if (!active || !motionEnabled) return;
      pieces.forEach((piece, index) => {
        const travel = (progress - 0.24) * (index % 2 ? -1 : 1);
        const x = Math.round(travel * (index + 1) * 180);
        const y = Math.round((progress - 0.5) * (index + 1) * -210);
        const depth = Math.round(Math.sin(progress * Math.PI * 2 + index) * 34);
        piece.style.transform = `translate3d(${x}px, ${y}px, ${depth}px) rotateX(${Math.round(progress * 85 + index * 18)}deg) rotateY(${Math.round(progress * 145 + index * 27)}deg)`;
      });
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(paint);
    };
    const measure = () => {
      // Cache layout dimensions on size changes, never on every scroll frame.
      distance = Math.max(
        0,
        document.documentElement.scrollHeight - window.innerHeight,
      );
      schedule();
    };
    const resize = new ResizeObserver(measure);
    resize.observe(document.body);
    window.addEventListener("resize", measure, { passive: true });
    window.addEventListener("scroll", schedule, { passive: true });
    measure();
    return () => {
      resize.disconnect();
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", schedule);
      cancelAnimationFrame(frame);
    };
  }, [active, motionEnabled]);
  return (
    <>
      <div className="studio-atmosphere" data-active={active && motionEnabled ? "true" : "false"} aria-hidden="true">
        <div className="atmosphere-color" />
        <svg
          className="atmosphere-lines"
          viewBox="0 0 1400 1000"
          preserveAspectRatio="xMidYMid slice"
        >
          <path d="M1300 -100 C500 0 1550 600 600 850 S0 1100 -200 500" />
          <path d="M1340 -100 C540 0 1590 600 640 850 S40 1100 -160 500" />
          <path
            className="atmosphere-trace"
            d="M1320 -100 C520 0 1570 600 620 850 S20 1100 -180 500"
          />
        </svg>
        <div ref={field} className="signal-depth-field">
          <span className="signal-piece signal-piece-one" />
          <span className="signal-piece signal-piece-two" />
          <span className="signal-piece signal-piece-three" />
        </div>
      </div>
      <div
        ref={bar}
        className="reading-progress"
        aria-hidden="true"
        style={{ transform: "scaleX(0)" }}
      />
    </>
  );
}
