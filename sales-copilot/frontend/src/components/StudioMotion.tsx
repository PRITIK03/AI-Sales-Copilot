import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { MotionConfig } from "motion/react";

const MotionPreferences = createContext({ enabled: false, toggle: () => {} });

export function StudioMotion({ children }: { children: ReactNode }) {
  const [enabled, setEnabled] = useState(
    () => !window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  useEffect(() => {
    document.documentElement.dataset.studioMotion = enabled ? "on" : "off";
    return () => {
      delete document.documentElement.dataset.studioMotion;
    };
  }, [enabled]);
  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setEnabled(!preference.matches);
    preference.addEventListener("change", update);
    return () => preference.removeEventListener("change", update);
  }, []);
  return (
    <MotionPreferences.Provider
      value={{ enabled, toggle: () => setEnabled((value) => !value) }}
    >
      <MotionConfig reducedMotion={enabled ? "never" : "always"}>
        {children}
      </MotionConfig>
    </MotionPreferences.Provider>
  );
}

export const useStudioMotion = () => useContext(MotionPreferences);
