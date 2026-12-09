import { afterEach, describe, expect, it, vi } from "vitest";
import { streamResearch } from "./streaming";
import { setWorkspaceKey } from "./client";

function mockStream(chunks: string[]) {
  const encoder = new TextEncoder();
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(
      new Response(
        new ReadableStream({
          start(controller) {
            chunks.forEach((chunk) =>
              controller.enqueue(encoder.encode(chunk)),
            );
            controller.close();
          },
        }),
        { headers: { "Content-Type": "text/event-stream" } },
      ),
    ),
  );
}
afterEach(() => {
  vi.unstubAllGlobals();
  setWorkspaceKey("");
});
describe("POST research stream", () => {
  it("reassembles split CRLF frames and returns the final payload", async () => {
    mockStream([
      ": heartbeat\r\n\r\nda",
      'ta:{"stage":"start"}\r',
      '\n\r\ndata: {"stage":"final","result":{"company_name":"Meridian"}}\r\n\r\n',
    ]);
    const events: string[] = [];
    const result = await streamResearch(
      { company_name: "Meridian" },
      "react",
      (event) => events.push(event.stage),
      undefined,
      true,
    );
    expect(events).toEqual(["start", "final"]);
    expect(result?.result?.company_name).toBe("Meridian");
    expect(fetch).toHaveBeenCalledWith(
      "/api/demo/research/stream",
      expect.objectContaining({ method: "POST" }),
    );
  });
  it("rejects an interrupted stream rather than showing false success", async () => {
    mockStream(['data: {"stage":"start"}\n\n']);
    await expect(
      streamResearch({ company_name: "x" }, "react", () => {}),
    ).rejects.toThrow("before research finished");
  });
  it("surfaces backend errors", async () => {
    mockStream(['data: {"stage":"error","error":"Provider unavailable"}\n\n']);
    await expect(
      streamResearch({ company_name: "x" }, "react", () => {}),
    ).rejects.toThrow("Provider unavailable");
  });
  it("rejects malformed events", async () => {
    mockStream(["data: not-json\n\n"]);
    await expect(
      streamResearch({ company_name: "x" }, "react", () => {}),
    ).rejects.toThrow("unreadable");
  });
  it("sends access keys in headers, never in URLs", async () => {
    setWorkspaceKey("private-workspace-key");
    mockStream(['data: {"stage":"final","result":{}}\n\n']);
    await streamResearch({ company_name: "x" }, "react", () => {});
    expect(fetch).toHaveBeenCalledWith(
      "/api/research/agent/stream?mode=react",
      expect.objectContaining({
        headers: expect.objectContaining({
          Authorization: "Bearer private-workspace-key",
        }),
      }),
    );
  });
});
