// Local diagnostics, not a cross-device FPS guarantee. Run browsers serially.
// Usage: node scripts/profile-rendering.mjs --label before --browsers chromium,firefox
import { chromium, firefox, webkit } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const arg = (name, fallback) => {
  const index = process.argv.indexOf(`--${name}`);
  return index < 0 ? fallback : process.argv[index + 1];
};
const output = fileURLToPath(
  new URL("../../../.local/performance/", import.meta.url),
);
await mkdir(output, { recursive: true });
const label = arg("label", "current").replace(/[^a-z0-9_-]/gi, "-");
const url = arg("url", "http://127.0.0.1:4173");
const scrollMode = arg("scroll-mode", "raf");
const results = [];
const variants = arg("cases", "baseline").split(",");
for (const name of arg("browsers", "chromium,firefox,webkit").split(",")) {
  const browser = await { chromium, firefox, webkit }[name].launch();
  try {
    for (const variant of variants) {
      const context = await browser.newContext({
        viewport: { width: 1440, height: 960 },
        deviceScaleFactor: 2,
      });
      const page = await context.newPage();
      const errors = [];
      page.on("pageerror", (error) => errors.push(error.message));
      await page.addInitScript(() => {
        window.renderProfile = { skipDraw: false, draws: 0 };
        for (const Context of [
          window.WebGLRenderingContext,
          window.WebGL2RenderingContext,
        ].filter(Boolean)) {
          for (const method of ["drawElements", "drawArrays"]) {
            const original = Context.prototype[method];
            Context.prototype[method] = function (...args) {
              window.renderProfile.draws++;
              if (!window.renderProfile.skipDraw)
                return original.apply(this, args);
            };
          }
        }
      });
      await page.goto(url);
      await page
        .getByRole("heading", { name: "A little signal. A real connection." })
        .waitFor();
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(2200); // exclude initial shader/font compilation
      const graphics = await page.evaluate(() => {
        const canvas = document.querySelector(".scene canvas");
        const gl = canvas?.getContext("webgl2");
        const info = gl?.getExtension("WEBGL_debug_renderer_info");
        return {
          webgl: !!gl,
          renderer: info
            ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL)
            : "unavailable",
          pixels: canvas ? canvas.width * canvas.height : 0,
        };
      });
      if (variant === "no-paint-effects")
        await page.addStyleTag({
          content: `
        .hero-grain, .atmosphere-lines {display:none!important}
        .studio-hero::after {filter:none!important}
        * {backdrop-filter:none!important}
      `,
        });
      const isolatedStyles = {
        "no-backdrop": "* {backdrop-filter:none!important}",
        "no-grain": ".hero-grain {display:none!important}",
        "no-blur": ".studio-hero::after {filter:none!important}",
        "no-atmosphere": ".studio-atmosphere {display:none!important}",
        "no-shadows": "* {box-shadow:none!important}",
        "no-gradients": "* {background-image:none!important}",
        "no-css-animation": "*,*::before,*::after {animation:none!important}",
        "canvas-layer":
          ".scene canvas {transform:translateZ(0);will-change:transform} .scene {contain:layout paint;isolation:isolate}",
        "simple-surfaces":
          ".studio-hero {background:#29283e!important} .studio-hero::before,.studio-hero::after,.hero-grain,.hero-orbits {display:none!important} .research-form-panel {background:#372d49!important}",
      };
      if (isolatedStyles[variant])
        await page.addStyleTag({ content: isolatedStyles[variant] });
      if (variant === "no-webgl")
        await page.evaluate(() => {
          window.renderProfile.skipDraw = true;
        });
      if (variant === "no-context")
        await page.evaluate(() => {
          document
            .querySelector(".scene canvas")
            ?.getContext("webgl2")
            ?.getExtension("WEBGL_lose_context")
            ?.loseContext();
        });
      if (variant === "no-motion")
        await page.emulateMedia({ reducedMotion: "reduce" });
      if (variant === "plain-page")
        await page.setContent(
          '<!doctype html><body style="height:4000px;background:#f4f3f9"><h1>Scroll baseline</h1></body>',
        );
      const sample = async (scroll) =>
        page.evaluate(
          async ({ scroll }) => {
            const samples = [];
            const start = performance.now();
            const draws = window.renderProfile.draws;
            let last = 0;
            await new Promise((resolve) => {
              const frame = (now) => {
                if (last) samples.push(now - last);
                last = now;
                if (scroll)
                  window.scrollTo({
                    top: Math.min(900, (now - start) * 0.36),
                    behavior: "instant",
                  });
                if (now - start < 2500) requestAnimationFrame(frame);
                else resolve();
              };
              requestAnimationFrame(frame);
            });
            samples.sort((a, b) => a - b);
            const round = (n) => Math.round(n * 10) / 10;
            return {
              frames: samples.length,
              medianMs: round(samples[Math.floor(samples.length * 0.5)] ?? 0),
              p95Ms: round(samples[Math.floor(samples.length * 0.95)] ?? 0),
              over50ms: samples.filter((n) => n > 50).length,
              drawCalls: window.renderProfile.draws - draws,
              scrollY: window.scrollY,
            };
          },
          { scroll },
        );
      const idle = await sample(false);
      await page.mouse.move(1040, 360);
      let scroll;
      if (scrollMode === "wheel") {
        const pending = sample(false);
        for (let i = 0; i < 18; i++) {
          await page.mouse.wheel(0, 50);
          await page.waitForTimeout(100);
        }
        scroll = await pending;
      } else scroll = await sample(true);
      const row = {
        browser: name,
        version: browser.version(),
        variant,
        scrollMode,
        graphics,
        finalQuality: await page
          .locator("html")
          .getAttribute("data-visual-quality"),
        idle,
        scroll,
        errors,
      };
      results.push(row);
      console.log(JSON.stringify(row));
      if (variant === "baseline")
        await page.screenshot({
          path: path.join(output, `${label}-${name}.png`),
        });
      await context.close();
      await writeFile(
        path.join(output, `${label}.json`),
        JSON.stringify({ url, results }, null, 2),
      );
    }
  } finally {
    await browser.close();
  }
}
