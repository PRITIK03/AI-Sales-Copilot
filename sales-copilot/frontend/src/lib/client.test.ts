import { afterEach, describe, expect, it, vi } from "vitest";
import { api, errorMessage, setWorkspaceKey } from "./client";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
  setWorkspaceKey("");
});

describe("API request boundaries", () => {
  it.each([
    new Headers({ Accept: "application/json" }),
    [["Accept", "application/json"]] as [string, string][],
  ])("merges caller headers with workspace authorization", async (headers) => {
    setWorkspaceKey("test-only");
    const fetcher = vi.fn().mockResolvedValue(new Response('{"ok":true}'));
    vi.stubGlobal("fetch", fetcher);
    await expect(api("/test", { headers })).resolves.toEqual({ ok: true });
    const sent = fetcher.mock.calls[0][1].headers as Headers;
    expect(sent.get("Authorization")).toBe("Bearer test-only");
    expect(sent.get("Accept")).toBe("application/json");
  });

  it.each(["timeout", "caller"])(
    "keeps both timeout and caller cancellation: %s",
    async (kind) => {
      vi.useFakeTimers();
      vi.stubGlobal(
        "fetch",
        vi.fn(
          (_url, options: RequestInit) =>
            new Promise((_resolve, reject) => {
              options.signal?.addEventListener(
                "abort",
                () => reject(options.signal?.reason),
                { once: true },
              );
            }),
        ),
      );
      const controller = new AbortController();
      const pending = api("/slow", { signal: controller.signal });
      const assertion = expect(pending).rejects.toMatchObject({
        name: kind === "caller" ? "AbortError" : "TimeoutError",
      });
      if (kind === "caller") controller.abort();
      else await vi.advanceTimersByTimeAsync(15000);
      await assertion;
      expect(vi.getTimerCount()).toBe(0);
    },
  );

  it.each(["null", "[]", "not json"])(
    "handles malformed error bodies without hiding the status: %s",
    async (body) => {
      expect(await errorMessage(new Response(body, { status: 503 }))).toContain(
        "503",
      );
    },
  );
  it("handles null validation entries", async () => {
    expect(
      await errorMessage(
        new Response('{"detail":[null,{"msg":"Too long"}]}', { status: 422 }),
      ),
    ).toBe("Invalid input. Too long");
  });
});
