let workspaceKey = "";
export function setWorkspaceKey(key: string) {
  workspaceKey = key;
}
export function apiHeaders(): Record<string, string> {
  return {
    "Content-Type": "application/json",
    ...(workspaceKey ? { Authorization: `Bearer ${workspaceKey}` } : {}),
  };
}
export async function errorMessage(response: Response): Promise<string> {
  const body = await response.json().catch(() => ({}));
  const detail = body && typeof body === "object" ? body.detail : undefined;
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail))
    return detail
      .map((e: unknown) =>
        e && typeof e === "object" && "msg" in e && typeof e.msg === "string"
          ? e.msg
          : "Invalid input",
      )
      .join(". ");
  return `Request failed (${response.status}). Please retry.`;
}
async function request<T>(
  path: string,
  options: RequestInit,
  read: (response: Response) => Promise<T>,
): Promise<T> {
  const headers = new Headers(apiHeaders());
  new Headers(options.headers).forEach((value, key) => headers.set(key, value));
  const controller = new AbortController();
  const cancel = () => controller.abort(options.signal?.reason);
  if (options.signal?.aborted) cancel();
  else options.signal?.addEventListener("abort", cancel, { once: true });
  const timer = setTimeout(
    () =>
      controller.abort(
        new DOMException(
          "The request timed out. Please retry.",
          "TimeoutError",
        ),
      ),
    15000,
  );
  try {
    const response = await fetch(`/api${path}`, {
      ...options,
      headers,
      signal: controller.signal,
    });
    if (!response.ok) throw new Error(await errorMessage(response));
    return await read(response);
  } finally {
    clearTimeout(timer);
    options.signal?.removeEventListener("abort", cancel);
  }
}
export function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  return request(path, options, (response) => response.json() as Promise<T>);
}
export function apiText(
  path: string,
  options: RequestInit = {},
): Promise<string> {
  return request(path, options, (response) => response.text());
}
export function downloadText(
  filename: string,
  content: string,
  type = "text/plain",
) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function safeUrl(value?: string | null): string | undefined {
  if (!value) return undefined;
  try {
    const url = new URL(value);
    return ["https:", "http:"].includes(url.protocol) ? url.href : undefined;
  } catch {
    return undefined;
  }
}
