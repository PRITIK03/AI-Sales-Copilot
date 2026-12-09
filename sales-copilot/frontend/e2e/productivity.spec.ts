import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

async function sample(page: Page, company: string) {
  await page.getByRole("button", { name: "Sample", exact: true }).click();
  await page.getByRole("textbox", { name: "Company name" }).fill(company);
  await page
    .getByRole("button", { name: "Research company", exact: true })
    .click();
  await expect(
    page
      .getByRole("region", { name: "Research result" })
      .getByRole("heading", { name: company, exact: true }),
  ).toBeVisible();
}

test("quick search supports keyboard navigation, escape, and empty results", async ({
  page,
}) => {
  await page.goto("/");
  const trigger = page.getByRole("button", {
    name: "Quick search",
    exact: true,
  });
  await trigger.click();
  const input = page.getByRole("combobox", { name: "Search workspace" });
  await expect(input).toBeFocused();
  await input.fill("no-matching-company-or-action");
  await expect(
    page.getByText("No matching briefs or actions.", { exact: false }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(trigger).toBeFocused();
  await page.keyboard.press("/");
  await expect(input).toBeFocused();
  await input.fill("quality");
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("heading", { name: "Quality lab", exact: true }),
  ).toBeVisible();
});

test("library sorting, combined filters, reset, and saved-brief search work", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByText("API connected")).toBeVisible();
  await sample(page, "Meridian");
  await sample(page, "Northstar");
  await page.getByRole("button", { name: /Prospect library/ }).click();
  await expect(page.locator(".library-row")).toHaveCount(2);
  await page.getByLabel("Sort briefs").selectOption("score");
  await expect(page.locator(".library-row").first()).toContainText("Meridian");
  await page
    .getByRole("button", { name: "Fit score 70+", exact: true })
    .click();
  await expect(page.locator(".library-row")).toHaveCount(1);
  await page.getByLabel("Filter prospects").fill("Northstar");
  await expect(
    page.getByRole("heading", { name: "No briefs match these filters." }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Reset filters", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Live research", exact: true })
    .click();
  await expect(page.locator(".library-row")).toHaveCount(0);
  await page
    .getByRole("button", { name: "Reset filters", exact: true })
    .click();
  await page.getByLabel("Filter prospects").fill("logistics");
  await expect(page.locator(".library-row")).toHaveCount(1);
  await expect(page.locator(".library-row")).toContainText("Northstar");
  await page.getByRole("button", { name: "Quick search", exact: true }).click();
  await page
    .getByRole("combobox", { name: "Search workspace" })
    .fill("Meridian");
  await page.keyboard.press("Enter");
  await expect(
    page
      .getByRole("region", { name: "Research result" })
      .getByRole("heading", { name: "Meridian", exact: true }),
  ).toBeInViewport();
  await expect(page.locator(".report-anchor")).toBeFocused();
});

test("mobile library and quick search remain accessible without horizontal overflow", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.getByText("API connected")).toBeVisible();
  await sample(page, "Meridian");
  await page.getByRole("button", { name: "Quick search", exact: true }).click();
  let audit = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  expect(audit.violations).toEqual([]);
  await page
    .getByRole("combobox", { name: "Search workspace" })
    .fill("library");
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("heading", { name: "Prospect library", exact: true }),
  ).toBeVisible();
  audit = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  expect(audit.violations).toEqual([]);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});
