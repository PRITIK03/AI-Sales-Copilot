import { useEffect, useRef, useState } from "react";
import { api } from "./client";
import { normalizeResearch } from "./research";
import type { Research } from "../types";

export const referenceCases = [
  { name: "Meridian", description: "Strong growth signals" },
  { name: "Arcwell", description: "Possible industry mismatch" },
  { name: "Northstar", description: "Thin evidence, cautious action" },
];

export function useQualityLab() {
  const [reports, setReports] = useState<Research[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);

  async function run() {
    if (request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    setError("");
    setReports([]);
    const results = await Promise.allSettled(
      referenceCases.map(async ({ name }) => {
        const raw = await api<unknown>("/demo/research", {
          method: "POST",
          body: JSON.stringify({ company_name: name }),
          signal: controller.signal,
        });
        const report = normalizeResearch(raw);
        if (!controller.signal.aborted)
          setReports((previous) => [...previous, report]);
        return report;
      }),
    );
    if (controller.signal.aborted) return;
    const missing = results.flatMap((result, index) =>
      result.status === "rejected" ? [referenceCases[index].name] : [],
    );
    setError(
      missing.length
        ? `Checks unavailable for ${missing.join(", ")}. Run the checks again to retry. Completed results remain available.`
        : "",
    );
    setBusy(false);
    request.current = null;
  }
  return { reports, busy, error, run };
}
export type QualityController = ReturnType<typeof useQualityLab>;
