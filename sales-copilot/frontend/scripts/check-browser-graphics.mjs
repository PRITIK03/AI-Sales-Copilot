// Fail early when the runner cannot exercise the WebGL lifecycle assertions.
// Linux CI runs this under Xvfb, matching the Firefox Playwright project.
import assert from "node:assert/strict";
import { firefox } from "playwright";

const browser = await firefox.launch({
  headless: !(process.env.CI && process.platform === "linux"),
});
try {
  const page = await browser.newPage();
  const graphics = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("webgl2");
    if (!context) return { available: false };
    const version = context.getParameter(context.VERSION);
    context.getExtension("WEBGL_lose_context")?.loseContext();
    return { available: true, version };
  });
  console.log(JSON.stringify({ browser: browser.version(), ...graphics }));
  assert(
    graphics.available,
    "Firefox needs a working WebGL2 context to verify rendering pause/resume. Check the CI display and Mesa driver setup.",
  );
} finally {
  await browser.close();
}
