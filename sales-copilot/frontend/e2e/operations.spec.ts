import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const liveBrief = {
  company_name: "Delayed Company",
  source_mode: "live",
  summary: "A researched company brief.",
  sources: [],
  signals: [],
};
async function connect(page: Page) {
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
  await page.goto("/");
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
}

test("batch keeps completed jobs when another status request fails and recovers automatically", async ({
  page,
}) => {
  let sent: unknown;
  let attempts = 0;
  await page.route("**/api/research/bulk", async (route) => {
    sent = route.request().postDataJSON();
    await route.fulfill({
      json: {
        jobs: [
          { job_id: "one", company_name: "Acme", status: "pending" },
          { job_id: "two", company_name: "Northstar", status: "pending" },
        ],
      },
    });
  });
  await page.route("**/api/jobs/one", (route) =>
    route.fulfill({
      json: {
        id: "one",
        company_name: "Acme",
        status: "done",
        result: { ...liveBrief, company_name: "Acme" },
      },
    }),
  );
  await page.route("**/api/jobs/two", (route) =>
    ++attempts === 1
      ? route.fulfill({
          status: 503,
          json: { detail: "Temporary interruption" },
        })
      : route.fulfill({
          json: {
            id: "two",
            company_name: "Northstar",
            status: "done",
            result: { ...liveBrief, company_name: "Northstar" },
          },
        }),
  );
  await connect(page);
  await page
    .getByRole("button", { name: "Batch research", exact: true })
    .click();
  await page.getByLabel("Company names").fill("Acme, acme\nNorthstar");
  await expect(page.getByText("1 duplicate name removed")).toBeVisible();
  await page
    .getByRole("button", { name: "Queue research", exact: true })
    .click();
  await expect(page.getByRole("button", { name: "Open brief" })).toHaveCount(1);
  expect(sent).toMatchObject({ companies: ["Acme", "Northstar"] });
  await expect(page.getByRole("alert")).toContainText("Retrying automatically");
  await expect(page.getByRole("button", { name: "Open brief" })).toHaveCount(
    2,
    { timeout: 10000 },
  );
  await expect(
    page.getByRole("progressbar", { name: "Batch progress" }),
  ).toHaveAttribute("aria-valuenow", "2");
  await expect(page.getByRole("alert")).toHaveCount(0);
  await page.getByRole("button", { name: "Open brief" }).first().click();
  await expect(
    page.getByRole("region", { name: "Research result" }),
  ).toContainText("Acme");
});

for (const operation of ["history", "research", "batch"] as const) {
  test(`disconnect clears live data even while ${operation} is in flight`, async ({
    page,
  }) => {
    const path =
      operation === "history"
        ? "/api/research/history"
        : operation === "batch"
          ? "/api/research/bulk"
          : "/api/research/agent/stream";
    const body =
      operation === "history"
        ? JSON.stringify([liveBrief])
        : operation === "batch"
          ? JSON.stringify({
              jobs: [
                {
                  job_id: "delayed",
                  company_name: "Delayed Company",
                  status: "pending",
                },
              ],
            })
          : `data: ${JSON.stringify({ stage: "final", result: liveBrief })}\n\n`;
    // Simulate a transport that resolves late even after cancellation, so the
    // state guards themselves must prevent restoration of disconnected data.
    await page.addInitScript(
      ({ path, body, operation }) => {
        const browser = window as typeof window & {
          pendingRequest?: boolean;
          releaseRequest?: () => void;
        };
        const original = window.fetch.bind(window);
        window.fetch = (input, options) => {
          if (String(input).startsWith(path)) {
            browser.pendingRequest = true;
            return new Promise<Response>((resolve) => {
              browser.releaseRequest = () =>
                resolve(
                  new Response(body, {
                    headers: {
                      "Content-Type":
                        operation === "research"
                          ? "text/event-stream"
                          : "application/json",
                    },
                  }),
                );
            });
          }
          return original(input, options);
        };
      },
      { path, body, operation },
    );
    await connect(page);
    if (operation === "history") {
      await page
        .getByRole("button", { name: "Prospect library", exact: true })
        .click();
      await page.getByRole("button", { name: "Load saved research" }).click();
    } else if (operation === "batch") {
      await page
        .getByRole("button", { name: "Batch research", exact: true })
        .click();
      await page.getByLabel("Company names").fill("Delayed Company");
      await page
        .getByRole("button", { name: "Queue research", exact: true })
        .click();
    } else {
      await page
        .getByRole("button", { name: "Research workspace", exact: true })
        .click();
      await page
        .getByRole("textbox", { name: "Company name" })
        .fill("Delayed Company");
      await page
        .getByRole("button", { name: "Research company", exact: true })
        .click();
    }
    await page.waitForFunction(
      () =>
        (window as typeof window & { pendingRequest?: boolean }).pendingRequest,
    );
    await page
      .getByRole("button", { name: "Workspace setup", exact: true })
      .first()
      .click();
    await page.getByRole("button", { name: "Disconnect", exact: true }).click();
    await page.evaluate(() =>
      (
        window as typeof window & { releaseRequest?: () => void }
      ).releaseRequest?.(),
    );
    await page
      .getByRole("button", { name: "Prospect library", exact: true })
      .click();
    await expect(
      page.getByRole("button", { name: "Load saved research" }),
    ).toHaveCount(0);
    await expect(page.locator(".library-row")).toHaveCount(0);
    await page
      .getByRole("button", { name: "Batch research", exact: true })
      .click();
    await expect(page.getByText("Your queue is clear")).toBeVisible();
    await page
      .getByRole("button", { name: "Research workspace", exact: true })
      .click();
    await expect(
      page.getByRole("region", { name: "Research result" }),
    ).toHaveCount(0);
    await expect(page.locator(".research-progress")).toHaveCount(0);
  });
}

test("quality checks preserve successful cases when one case fails", async ({
  page,
}) => {
  await page.route("**/api/demo/research", (route) =>
    route.request().postDataJSON().company_name === "Arcwell"
      ? route.fulfill({ status: 503, json: { detail: "Unavailable" } })
      : route.continue(),
  );
  await page.goto("/");
  await page.getByRole("button", { name: "Quality lab", exact: true }).click();
  await page.getByRole("button", { name: "Run sample checks" }).click();
  await expect(page.getByText("5/5", { exact: true })).toHaveCount(2);
  await expect(page.getByRole("alert")).toContainText("Arcwell");
  await expect(
    page.getByRole("button", { name: "Inspect this result" }),
  ).toHaveCount(2);
  await expect(
    page.getByText("Check unavailable", { exact: true }),
  ).toBeVisible();
});

test("operations screens remain accessible and fit a narrow viewport", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  for (const name of ["Batch research", "Quality lab"]) {
    await page.getByRole("button", { name: "Open navigation" }).click();
    await page.getByRole("button", { name, exact: true }).click();
    await expect(
      page.getByRole("heading", { name, exact: true }),
    ).toBeVisible();
    await expect
      .poll(() =>
        page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      )
      .toBe(true);
    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
      .analyze();
    expect(results.violations).toEqual([]);
  }
});
