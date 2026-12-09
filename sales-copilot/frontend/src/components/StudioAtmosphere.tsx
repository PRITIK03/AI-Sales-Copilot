import { useEffect, useRef } from "react";

export default function StudioAtmosphere() {
  const bar = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let frame = 0;
    let distance = 0;
    const paint = () => {
      frame = 0;
      if (bar.current)
        bar.current.style.transform = `scaleX(${distance ? Math.min(1, Math.max(0, window.scrollY / distance)) : 0})`;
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
  }, []);
  return (
    <>
      <div className="studio-atmosphere" aria-hidden="true">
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
