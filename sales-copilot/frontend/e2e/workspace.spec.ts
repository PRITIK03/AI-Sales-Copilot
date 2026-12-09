import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test("demo: evidence, editable outreach, export, trace, and library", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await expect(page.getByText("API connected")).toBeVisible();
  await page.getByRole("button", { name: "Try a sample", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Meridian", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("Sample report with fictional company data."),
  ).toBeVisible();
  await page.getByRole("tab", { name: /Evidence/ }).click();
  await expect(
    page.getByText("Meridian · Series B announcement"),
  ).toBeVisible();
  await page.getByRole("tab", { name: "Outreach", exact: true }).click();
  await page
    .getByLabel("Subject", { exact: true })
    .fill("My personalized opening");
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export brief" }).click();
  expect((await download).suggestedFilename()).toBe("Meridian-brief.md");
  await page.getByRole("button", { name: "Yes", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("Feedback recorded");
  await page.getByRole("tab", { name: "Run details" }).click();
  await expect(page.getByText("5/5 passed")).toBeVisible();
  await page.getByRole("button", { name: /Prospect library/ }).click();
  await expect(
    page.getByRole("heading", { name: "Prospect library" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: /Meridian Sample report/ }),
  ).toBeVisible();
  expect(errors).toEqual([]);
});

test("ideal customer changes sample score and unknown companies fail clearly", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Sample", exact: true }).click();
  await page.getByRole("button", { name: /Your ideal customer/ }).click();
  await page.getByLabel("Industry", { exact: true }).fill("Logistics");
  await page.getByRole("textbox", { name: "Company name" }).fill("Meridian");
  await page.getByRole("button", { name: "Research company" }).click();
  await expect(page.getByText("67", { exact: true })).toBeVisible();
  await page
    .getByRole("textbox", { name: "Company name" })
    .fill("Unlisted Company");
  await page.getByRole("button", { name: "Research company" }).click();
  await expect(page.getByRole("alert")).toContainText(
    "Choose Meridian, Arcwell, or Northstar",
  );
});

test("quality lab executes all sample cases", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Quality lab", exact: true }).click();
  await page.getByRole("button", { name: "Run sample checks" }).click();
  await expect(page.getByText("5/5", { exact: true })).toHaveCount(3);
  await expect(page.getByText("Inspect this result")).toHaveCount(3);
});

test("live mode is gated and secrets are not stored in the browser", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.getByRole("button", { name: "Live", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Live", exact: true }).click();
  await page
    .getByRole("textbox", { name: "Company name" })
    .fill("Example Company");
  await expect(
    page.getByRole("button", { name: "Research company" }),
  ).toBeDisabled();
  await page.getByRole("button", { name: /Open setup/ }).click();
  await expect(page.getByLabel("Workspace access key")).toHaveAttribute(
    "type",
    "password",
  );
  expect(
    await page.evaluate(() => [localStorage.length, sessionStorage.length]),
  ).toEqual([0, 0]);
});

test("live research remains available when the optional sample catalog fails", async ({
  page,
}) => {
  await page.route("**/api/demo/catalog", (route) =>
    route.fulfill({ status: 503, body: "Unavailable" }),
  );
  await page.route("**/api/capabilities", (route) =>
    route.fulfill({
      json: {
        live_research: true,
        workspace_locked: true,
        demo: true,
        news: false,
        version: "0.4.0",
      },
    }),
  );
  await page.route("**/api/integrations", (route) =>
    route.fulfill({ json: { email: false, crm: false } }),
  );
  let liveRequests = 0;
  await page.route(/\/api\/research\/agent\/stream(?:\?.*)?$/, (route) => {
    liveRequests++;
    return route.fulfill({
      contentType: "text/event-stream",
      body:
        "data: " +
        JSON.stringify({
          stage: "final",
          result: {
            company_name: "Connected Company",
            source_mode: "live",
            summary: "A connected workspace research result.",
            sources: [],
            signals: [],
            outreach: null,
            lead_score: null,
          },
        }) +
        "\n\n",
    });
  });
  await page.goto("/");
  await expect(page.getByText("API connected")).toBeVisible();
  await page
    .getByRole("button", { name: "Start researching", exact: true })
    .click();
  await expect(
    page.getByRole("textbox", { name: "Company name" }),
  ).toBeFocused();
  await page.getByRole("button", { name: "Open setup", exact: true }).click();
  await page
    .getByLabel("Workspace access key")
    .fill("test-workspace-key-for-browser-only-000000");
  await page
    .getByRole("button", { name: "Connect workspace", exact: true })
    .click();
  await expect(
    page.getByText("Workspace connected", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: /New research/ }).click();
  await page
    .getByRole("textbox", { name: "Company name" })
    .fill("Connected Company");
  await page
    .getByRole("button", { name: "Research company", exact: true })
    .click();
  const report = page.getByRole("region", { name: "Research result" });
  await expect(
    report.getByRole("heading", { name: "Connected Company", exact: true }),
  ).toBeVisible();
  await expect(
    report.getByText("Live research", { exact: true }),
  ).toBeVisible();
  await expect(report.getByText("Sample report", { exact: true })).toHaveCount(
    0,
  );
  expect(liveRequests).toBe(1);
});

test("mobile navigation, reduced motion, and horizontal layout", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(
    page.getByRole("button", { name: "Play 3D animation" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Open navigation" }).click();
  await page.getByRole("button", { name: "Quality lab", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Quality lab" }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
});

test("home and evidence views pass core accessibility checks", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByText("API connected")).toBeVisible();
  let results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  expect(results.violations).toEqual([]);
  await page
    .getByRole("button", { name: "Your ideal customer", exact: true })
    .click();
  await expect(page.getByLabel("Industry", { exact: true })).toBeVisible();
  results = await new AxeBuilder({ page })
    .include(".research-form-panel")
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  expect(results.violations).toEqual([]);
  await page.getByRole("button", { name: "Try a sample", exact: true }).click();
  await page.getByRole("tab", { name: /Evidence/ }).click();
  results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  expect(results.violations).toEqual([]);
});

test("keyboard shortcut returns to and focuses research", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Quality lab", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Quality lab" }),
  ).toBeVisible();
  await page.keyboard.press("Control+k");
  await expect(
    page.getByRole("textbox", { name: "Company name" }),
  ).toBeFocused();
});

test("studio lens, motion preference, and reasoning desk use actual demo responses", async ({
  page,
}) => {
  const exampleRequests: string[] = [];
  page.on("request", (request) => {
    if (request.url().endsWith("/api/demo/research"))
      exampleRequests.push(request.postDataJSON().company_name);
  });
  await page.goto("/");
  await page
    .getByRole("button", { name: "Focus outreach", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Explore outreach", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await page
    .getByRole("button", { name: "Explore opportunity", exact: true })
    .click();
  await expect(
    page.getByText("Find the signal that matters to you."),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Explore opportunity", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Pause motion", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Play 3D animation" }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => getComputedStyle(document.documentElement).scrollBehavior,
    ),
  ).toBe("auto");
  const desk = page.getByRole("region", {
    name: "Follow the signal. See the whole story.",
  });
  await desk.scrollIntoViewIfNeeded();
  await expect(
    desk.getByRole("heading", { name: "Meridian · company brief" }),
  ).toBeVisible();
  await desk
    .getByRole("button", { name: "Fit Is there an opportunity?" })
    .click();
  await expect(desk.getByText("87", { exact: true })).toBeVisible();
  await desk.getByRole("button", { name: "Northstar", exact: true }).click();
  await expect(desk.getByText("42", { exact: true })).toBeVisible();
  await desk.getByRole("button", { name: "Meridian", exact: true }).click();
  await expect(desk.getByText("87", { exact: true })).toBeVisible();
  await desk.getByRole("button", { name: "Northstar", exact: true }).click();
  await expect(desk.getByText("42", { exact: true })).toBeVisible();
  expect(exampleRequests).toEqual(["Meridian", "Northstar"]);
  await desk.getByRole("button", { name: "Draft How do we start?" }).click();
  await expect(
    desk.getByRole("heading", {
      name: "A question about Northstar's account research",
    }),
  ).toBeVisible();
  const audit = await new AxeBuilder({ page })
    .include(".signal-playground")
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  expect(audit.violations).toEqual([]);
  await desk.getByRole("button", { name: "Open full brief" }).click();
  await expect(
    page
      .getByRole("region", { name: "Research result" })
      .getByRole("heading", { name: "Northstar", exact: true }),
  ).toBeVisible();
});

test("research remains usable when WebGL is unavailable", async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (
      type: string,
      ...args: unknown[]
    ) {
      if (type.includes("webgl")) return null;
      return Reflect.apply(original, this, [type, ...args]);
    } as typeof original;
  });
  await page.goto("/");
  await expect(page.locator(".scene .scene-fallback")).toBeVisible();
  await page.getByRole("button", { name: "Try a sample", exact: true }).click();
  await expect(
    page
      .getByRole("region", { name: "Research result" })
      .getByRole("heading", { name: "Meridian", exact: true }),
  ).toBeVisible();
});

test("premium lower sections, source focus, and report actions work on mobile", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.getByRole("link", { name: "About Relay", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "For the work before the first hello." }),
  ).toBeVisible();
  let audit = await new AxeBuilder({ page })
    .include(".about-relay")
    .include(".closing-note")
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  expect(audit.violations).toEqual([]);
  await page.getByRole("button", { name: "Research another company" }).click();
  await expect(
    page.getByRole("textbox", { name: "Company name" }),
  ).toBeFocused();
  await page.getByRole("button", { name: "Sample", exact: true }).click();
  await page.getByRole("textbox", { name: "Company name" }).fill("Meridian");
  await page
    .getByRole("button", { name: "Research company", exact: true })
    .click();
  const report = page.getByRole("region", { name: "Research result" });
  await expect(
    report.getByRole("heading", { name: "Meridian", exact: true }),
  ).toBeVisible();
  audit = await new AxeBuilder({ page })
    .include(".premium-report")
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  expect(audit.violations).toEqual([]);
  await report
    .getByRole("button", { name: "View source [S2]", exact: true })
    .first()
    .click();
  const selected = report.locator('details[data-selected="true"]');
  await expect(selected).toContainText("Series B announcement");
  await expect(selected.locator("summary")).toBeFocused();
  await report.getByRole("button", { name: "Personalize outreach" }).click();
  await expect(page.getByLabel("Subject", { exact: true })).toBeVisible();
  audit = await new AxeBuilder({ page })
    .include(".premium-report")
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  expect(audit.violations).toEqual([]);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});

test("partial provider output renders useful empty states without crashing", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.route("**/api/demo/research/stream", (route) =>
    route.fulfill({
      contentType: "text/event-stream",
      body:
        "data: " +
        JSON.stringify({
          stage: "final",
          result: {
            company_name: "Partial Company",
            source_mode: "demo",
            summary: "This example has incomplete provider fields.",
            sources: null,
            signals: [{ headline: "Unclassified update" }],
            lead_score: { score: null, reasoning: null },
            outreach: null,
          },
        }) +
        "\n\n",
    }),
  );
  await page.goto("/");
  await page.getByRole("button", { name: "Try a sample", exact: true }).click();
  const report = page.getByRole("region", { name: "Research result" });
  await expect(report.getByText("Not scored", { exact: true })).toBeVisible();
  await report.getByRole("tab", { name: /Evidence/ }).click();
  await expect(
    report.getByRole("heading", { name: "No source records available" }),
  ).toBeVisible();
  await report.getByRole("tab", { name: "Outreach", exact: true }).click();
  await expect(
    report.getByText(/No outreach draft was produced/),
  ).toBeVisible();
  expect(errors).toEqual([]);
});

test("a failed research request can be retried without reloading", async ({
  page,
}) => {
  let attempts = 0;
  await page.route("**/api/demo/research/stream", async (route) => {
    attempts++;
    if (attempts === 1)
      await route.fulfill({
        status: 503,
        contentType: "application/json",
        body: JSON.stringify({
          detail: "Research service is temporarily unavailable.",
        }),
      });
    else await route.continue();
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Try a sample", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText(
    "temporarily unavailable",
  );
  await page.getByRole("button", { name: "Retry research" }).click();
  await expect(
    page
      .getByRole("region", { name: "Research result" })
      .getByRole("heading", { name: "Meridian", exact: true }),
  ).toBeVisible();
  expect(attempts).toBe(2);
});
