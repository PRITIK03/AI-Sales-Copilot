import { useEffect, useRef, type PointerEvent, type RefObject } from "react";
import { useSpring } from "motion/react";
import { useStudioMotion } from "../components/StudioMotion";

// Measure a stationary boundary, never the tilted element. Motion values keep
// pointer work out of React renders and settle without a second animation loop.
export function usePointerDepth(boundary: RefObject<HTMLElement>) {
  const { enabled } = useStudioMotion();
  const bounds = useRef<DOMRect | null>(null);
  const spring = { stiffness: 180, damping: 28, mass: 0.8, restDelta: 0.001 };
  const x = useSpring(0, spring);
  const y = useSpring(0, spring);
  const lift = useSpring(0, spring);

  useEffect(() => {
    bounds.current = null;
    if (!enabled) {
      x.jump(0);
      y.jump(0);
      lift.jump(0);
      return;
    }
    const reset = (event?: Event) => {
      bounds.current = null;
      if (event?.type === "scroll") {
        x.jump(0);
        y.jump(0);
        lift.jump(0);
        return;
      }
      x.set(0);
      y.set(0);
      lift.set(0);
    };
    // A stationary pointer must not leave a card tilted after scrolling away.
    window.addEventListener("scroll", reset, { passive: true });
    window.addEventListener("resize", reset, { passive: true });
    window.addEventListener("blur", reset);
    document.addEventListener("visibilitychange", reset);
    return () => {
      window.removeEventListener("scroll", reset);
      window.removeEventListener("resize", reset);
      window.removeEventListener("blur", reset);
      document.removeEventListener("visibilitychange", reset);
    };
  }, [enabled, x, y, lift]);

  const reset = () => {
    bounds.current = null;
    x.set(0);
    y.set(0);
    lift.set(0);
  };
  const move = (event: PointerEvent<HTMLElement>) => {
    if (
      !enabled ||
      event.pointerType !== "mouse" ||
      !boundary.current
    )
      return;
    const rect = (bounds.current ??= boundary.current.getBoundingClientRect());
    if (!rect.width || !rect.height) return;
    const clamp = (value: number) => Math.max(-1, Math.min(1, value));
    x.set(clamp(((event.clientX - rect.left) / rect.width - 0.5) * 2));
    y.set(clamp(((event.clientY - rect.top) / rect.height - 0.5) * 2));
    lift.set(-4);
  };
  return {
    x,
    y,
    lift,
    bind: {
      onPointerEnter: move,
      onPointerMove: move,
      onPointerLeave: reset,
      onPointerCancel: reset,
    },
  };
}
