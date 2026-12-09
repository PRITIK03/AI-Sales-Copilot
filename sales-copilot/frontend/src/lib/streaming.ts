import { apiHeaders, errorMessage } from "./client";

export interface StreamEvent {
  stage: string;
  company_name?: string;
  mode?: string;
  tool?: string;
  tool_result?: string;
  tool_ok?: boolean;
  clarify_candidates?: string[];
  lead_score?: Record<string, unknown>;
  outreach?: Record<string, unknown>;
  summary_preview?: string;
  error?: string;
  result?: Record<string, unknown>;
  matched_name?: string;
}

/**
 * Consume the backend's POST-based SSE stream (fetch + ReadableStream —
 * EventSource cannot send POST bodies). Parses `data: {...}\n\n` frames
 * and invokes onEvent for each. Resolves with the `final` event.
 */
export async function streamResearch(
  body: {
    company_name: string;
    icp?: Record<string, unknown>;
    refresh?: boolean;
  },
  mode: "react" | "pipeline",
  onEvent: (e: StreamEvent) => void,
  signal?: AbortSignal,
  demo = false,
): Promise<StreamEvent | null> {
  const timeout = new AbortController();
  const abort = () => timeout.abort(signal?.reason);
  signal?.addEventListener("abort", abort, { once: true });
  if (signal?.aborted) abort();
  const timer = setTimeout(
    () => timeout.abort(new Error("Research timed out. Retry in a moment.")),
    180000,
  );
  let reader: ReadableStreamDefaultReader<Uint8Array> | undefined;
  try {
    const res = await fetch(
      demo
        ? "/api/demo/research/stream"
        : `/api/research/agent/stream?mode=${mode}`,
      {
        method: "POST",
        headers: apiHeaders(),
        body: JSON.stringify(body),
        signal: timeout.signal,
      },
    );

    if (!res.ok || !res.body) {
      throw new Error(await errorMessage(res));
    }
    if (!res.headers.get("content-type")?.includes("text/event-stream"))
      throw new Error(
        "The server returned an invalid stream. Check the API connection.",
      );

    reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let finalEvent: StreamEvent | null = null;

    const handleFrame = (frame: string) => {
      const data = frame
        .split(/\r?\n/)
        .filter((line) => line.startsWith("data:"))
        .map((line) => line.slice(5).trimStart())
        .join("\n");
      if (data) {
        let event: StreamEvent;
        try {
          event = JSON.parse(data) as StreamEvent;
        } catch {
          throw new Error(
            "The server sent an unreadable research event. Please retry.",
          );
        }
        if (event.stage === "error") {
          throw new Error(event.error || "Pipeline error");
        }
        onEvent(event);
        if (event.stage === "final") finalEvent = event;
      }
    };

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      if (buffer.length > 2_000_000)
        throw new Error("Research stream exceeded the safe response size.");
      let separator: RegExpExecArray | null;
      while ((separator = /\r?\n\r?\n/.exec(buffer)) !== null) {
        const frame = buffer.slice(0, separator.index);
        buffer = buffer.slice(separator.index + separator[0].length);
        handleFrame(frame);
      }
      if (finalEvent) break;
    }
    if (buffer.trim()) handleFrame(buffer);

    if (!finalEvent)
      throw new Error(
        "Connection ended before research finished. Please retry.",
      );
    return finalEvent;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", abort);
    await reader?.cancel().catch(() => {});
    reader?.releaseLock();
  }
}
