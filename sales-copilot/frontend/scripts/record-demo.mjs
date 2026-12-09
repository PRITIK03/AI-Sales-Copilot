// Run with both local servers running: npm run demo:record
// Generated media is local and ignored by Git. No live APIs or actions are used.
import { chromium } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const output = fileURLToPath(new URL("../../../.local/demo/", import.meta.url));
await mkdir(output, { recursive: true });
const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: { width: 1440, height: 960 },
  deviceScaleFactor: 2,
  recordVideo: { dir: output, size: { width: 1440, height: 960 } },
});
const page = await context.newPage();
// Capture the full report as a document without viewport-fixed navigation.
const reportCaptureStyle =
  ".topbar, .reading-progress { visibility: hidden !important; } .premium-report .report-tabs { position: static !important; } :focus-visible { outline: none !important; }";
try {
  await page.goto("http://127.0.0.1:5173");
  await page.getByText("API connected").waitFor();
  await page.locator(".scene canvas").waitFor();
  // Brief intentional pauses make this exported walkthrough readable.
  await page.waitForTimeout(1800);
  await page.screenshot({ path: path.join(output, "relay-hero.png") });
  const hero = await page.locator(".studio-hero").boundingBox();
  if (hero) {
    await page.mouse.move(
      hero.x + hero.width * 0.65,
      hero.y + hero.height * 0.3,
      { steps: 28 },
    );
    await page.mouse.move(
      hero.x + hero.width * 0.92,
      hero.y + hero.height * 0.65,
      { steps: 38 },
    );
    await page.waitForTimeout(600);
  }
  await page
    .getByRole("button", { name: "Explore opportunity", exact: true })
    .click();
  await page.waitForTimeout(1400);
  await page
    .getByRole("button", { name: "Your ideal customer", exact: true })
    .click();
  await page.getByLabel("Industry", { exact: true }).fill("B2B SaaS");
  await page
    .getByLabel("Company size", { exact: true })
    .fill("50–250 employees");
  await page.getByLabel("Region", { exact: true }).fill("North America");
  await page
    .getByLabel("What you sell", { exact: true })
    .fill("Sales research software");
  await page.waitForTimeout(700);
  await page.locator(".research-form-panel").screenshot({
    path: path.join(output, "relay-profile.png"),
    style: reportCaptureStyle,
  });
  await page
    .getByRole("button", { name: "Your ideal customer", exact: true })
    .click();
  await page.locator(".prospect-grid").scrollIntoViewIfNeeded();
  await page.locator(".studio-prospect").first().hover();
  await page.waitForTimeout(900);
  await page.locator(".studio-prospect").nth(2).hover();
  await page.waitForTimeout(900);
  await page.mouse.move(240, 100);
  await page.waitForTimeout(550);
  await page.locator(".prospect-grid").screenshot({
    path: path.join(output, "relay-cards.png"),
    style: reportCaptureStyle,
  });
  await page.locator(".studio-prospect").nth(1).hover();
  await page.waitForTimeout(900);
  const desk = page.getByRole("region", {
    name: "Follow the signal. See the whole story.",
  });
  await desk.scrollIntoViewIfNeeded();
  await desk
    .getByRole("heading", { name: "Meridian · company brief" })
    .waitFor();
  await page.waitForTimeout(1100);
  await desk
    .getByRole("button", { name: "Fit Is there an opportunity?" })
    .click();
  await desk.getByText("87", { exact: true }).waitFor();
  await page.waitForTimeout(1500);
  await desk.screenshot({ path: path.join(output, "relay-signal-desk.png") });
  const about = page.locator("#about-relay");
  await about.scrollIntoViewIfNeeded();
  await page.locator(".folio-front").waitFor();
  await page.locator(".folio-stage").hover({ position: { x: 320, y: 100 } });
  await page.waitForTimeout(1300);
  await about.screenshot({ path: path.join(output, "relay-about.png") });
  await page.locator(".closing-note").scrollIntoViewIfNeeded();
  await page.waitForTimeout(900);
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "smooth" }));
  await page.waitForTimeout(1100);
  await page.screenshot({
    path: path.join(output, "relay-desktop.png"),
    fullPage: true,
  });
  await page.getByRole("button", { name: "Try a sample", exact: true }).click();
  await page.getByRole("heading", { name: "Meridian", exact: true }).waitFor();
  await page
    .getByRole("region", { name: "Research result" })
    .scrollIntoViewIfNeeded();
  await page.waitForTimeout(1800);
  await page.screenshot({
    path: path.join(output, "relay-brief.png"),
    fullPage: true,
  });
  await page.locator(".signal-row").last().scrollIntoViewIfNeeded();
  await page.waitForTimeout(400);
  await page.locator(".premium-report").screenshot({
    path: path.join(output, "relay-report.png"),
    style: reportCaptureStyle,
  });
  await page.getByRole("tab", { name: /Evidence/ }).click();
  await page.waitForTimeout(2000);
  await page.getByRole("tab", { name: "Outreach", exact: true }).click();
  await page
    .getByLabel("Subject", { exact: true })
    .fill("A research workflow for Meridian’s growing team");
  await page.waitForTimeout(2000);
  await page.locator(".premium-report").screenshot({
    path: path.join(output, "relay-outreach.png"),
    style: reportCaptureStyle,
  });
  await page.getByRole("tab", { name: "Run details" }).click();
  await page.waitForTimeout(2000);
  await page.getByRole("button", { name: "Quality lab", exact: true }).click();
  await page.getByRole("button", { name: "Run sample checks" }).click();
  await page.getByText("5/5", { exact: true }).first().waitFor();
  await page.waitForTimeout(2000);
  await page.screenshot({
    path: path.join(output, "relay-quality.png"),
    fullPage: true,
  });
  await page.getByRole("button", { name: /Prospect library/ }).click();
  await page.waitForTimeout(1500);
  await page
    .getByRole("button", { name: "Research workspace", exact: true })
    .click();
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "smooth" }));
  await page.waitForTimeout(1500);
} finally {
  await context.close();
}
await page.video().saveAs(path.join(output, "relay-walkthrough.webm"));
const mobile = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
  reducedMotion: "reduce",
});
const phone = await mobile.newPage();
await phone.goto("http://127.0.0.1:5173");
await phone.getByText("API connected").waitFor();
await phone.locator(".scene canvas").waitFor();
await phone
  .getByRole("region", { name: "Follow the signal. See the whole story." })
  .scrollIntoViewIfNeeded();
await phone
  .getByRole("heading", { name: "Meridian · company brief" })
  .waitFor();
await phone.evaluate(() => window.scrollTo(0, 0));
await phone.screenshot({
  path: path.join(output, "relay-mobile.png"),
  fullPage: true,
});
await phone
  .getByRole("button", { name: "Your ideal customer", exact: true })
  .click();
await phone.getByLabel("Industry", { exact: true }).waitFor();
await phone.locator(".research-form-panel").screenshot({
  path: path.join(output, "relay-profile-mobile.png"),
  style: reportCaptureStyle,
});
if (
  await phone.evaluate(() => document.documentElement.scrollWidth > innerWidth)
) {
  throw new Error("The expanded mobile form overflows the viewport.");
}
await mobile.close();
await browser.close();
console.log("Demo video and high-resolution screenshots saved to: " + output);
