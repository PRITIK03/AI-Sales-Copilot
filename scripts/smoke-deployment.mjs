// Read-only deployment checks plus one explicitly fictional sample replay.
// Run: node scripts/smoke-deployment.mjs https://your-relay-host
import assert from "node:assert/strict";

const base = new URL(process.argv[2] || "http://127.0.0.1:5173");
assert(
  ["http:", "https:"].includes(base.protocol),
  "Use an HTTP(S) application URL.",
);
async function request(path, options = {}) {
  return fetch(new URL(path, base), {
    ...options,
    signal: AbortSignal.timeout(20000),
  });
}

const health = await request("/healthz");
assert.equal(health.status, 200, "Frontend health check failed.");
assert.equal((await health.text()).trim(), "ok");

const home = await request("/");
assert.equal(home.status, 200, "The production frontend did not load.");
assert.match(
  home.headers.get("content-security-policy") || "",
  /default-src 'self'/,
);
assert.equal(home.headers.get("x-content-type-options"), "nosniff");
assert.match(home.headers.get("cache-control") || "", /no-cache/);
const html = await home.text();
const entry = html.match(/src="(\/assets\/[^\"]+\.js)"/)?.[1];
assert(entry, "The HTML must reference a built JavaScript asset.");
const asset = await request(entry, { headers: { "Accept-Encoding": "gzip" } });
assert.equal(asset.status, 200);
assert.match(asset.headers.get("cache-control") || "", /max-age=31536000/);
assert.equal(
  asset.headers.get("content-encoding"),
  "gzip",
  "Built JavaScript should be compressed.",
);
assert.equal((await request("/assets/does-not-exist.js")).status, 404);
assert.match(
  await (await request("/workspace/deep-link")).text(),
  /<div id="root">/,
);

assert.equal(
  (await request("/api/health")).status,
  200,
  "Backend is unreachable through the proxy.",
);
const protectedRoute = await request("/api/research/history");
assert(
  [401, 503].includes(protectedRoute.status),
  "Private research must reject anonymous access.",
);

const stream = await request("/api/demo/research/stream", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ company_name: "Meridian" }),
});
assert.equal(stream.status, 200);
assert.match(stream.headers.get("content-type") || "", /text\/event-stream/);
const events = (await stream.text())
  .split("\n")
  .filter((line) => line.startsWith("data: "))
  .map((line) => JSON.parse(line.slice(6)));
const final = events.find((event) => event.stage === "final");
assert(final, "The proxy did not deliver the final research event.");
assert.equal(final.result.source_mode, "demo");
console.log(
  "Deployment smoke checks passed: frontend, headers, cache, compression, API protection, and sample streaming.",
);
