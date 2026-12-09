import { useEffect, useRef, useState, type FormEvent } from "react";
import { api } from "./client";
import { parseCompanies } from "./companies";
import type { ICP, Job } from "../types";

const isActive = (job: Job) =>
  job.status === "pending" || job.status === "running";

export function useBatchResearch(
  profile: ICP,
  ready: boolean,
  notify: (message: string) => void,
) {
  const [text, setText] = useState("");
  const [jobs, setJobs] = useState<Job[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  const submission = useRef<AbortController | null>(null);
  const polling = useRef<AbortController | null>(null);
  const failures = useRef(0);
  const parsed = parseCompanies(text);

  useEffect(() => {
    if (!jobs.some(isActive)) return;
    const controller = new AbortController();
    polling.current = controller;
    const timer = setTimeout(
      async () => {
        const updates = await Promise.allSettled(
          jobs.map((job) =>
            isActive(job)
              ? api<Job>("/jobs/" + encodeURIComponent(job.id), {
                  signal: controller.signal,
                })
              : Promise.resolve(job),
          ),
        );
        if (controller.signal.aborted) return;
        const missed = updates.filter(
          (update) => update.status === "rejected",
        ).length;
        failures.current = missed ? failures.current + 1 : 0;
        setError(
          missed
            ? `Could not refresh ${missed} ${missed === 1 ? "job" : "jobs"}. Retrying automatically; completed results are available.`
            : "",
        );
        // A failed status request must never discard another job's successful result.
        setJobs(
          updates.map((update, index) =>
            update.status === "fulfilled" ? update.value : jobs[index],
          ),
        );
      },
      Math.min(2000 * 2 ** failures.current, 15000),
    );
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [jobs, revision]);

  useEffect(
    () => () => {
      submission.current?.abort();
      polling.current?.abort();
    },
    [],
  );

  function reset() {
    submission.current?.abort();
    submission.current = null;
    polling.current?.abort();
    failures.current = 0;
    setJobs([]);
    setText("");
    setBusy(false);
    setError("");
  }

  async function queue(event: FormEvent) {
    event.preventDefault();
    if (!ready || submission.current || jobs.some(isActive)) return;
    if (!parsed.companies.length || parsed.error) {
      setError(parsed.error || "Add at least one company to begin.");
      return;
    }
    const controller = new AbortController();
    submission.current = controller;
    setBusy(true);
    setError("");
    try {
      const data = await api<{
        jobs: { job_id: string; company_name: string; status: string }[];
      }>("/research/bulk", {
        method: "POST",
        signal: controller.signal,
        body: JSON.stringify({ companies: parsed.companies, icp: profile }),
      });
      if (controller.signal.aborted) return;
      failures.current = 0;
      setJobs(data.jobs.map((job) => ({ ...job, id: job.job_id })));
      notify(`${data.jobs.length} research jobs queued.`);
    } catch (cause) {
      if (!controller.signal.aborted)
        setError(
          cause instanceof Error ? cause.message : "Batch could not be queued.",
        );
    } finally {
      if (submission.current === controller) {
        submission.current = null;
        setBusy(false);
      }
    }
  }

  return {
    text,
    setText,
    parsed,
    jobs,
    busy,
    error,
    setError,
    queue,
    reset,
    active: jobs.filter(isActive).length,
    retry: () => {
      failures.current = 0;
      setRevision((value) => value + 1);
    },
  };
}

export type BatchController = ReturnType<typeof useBatchResearch>;
