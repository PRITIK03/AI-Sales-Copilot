import { expect, test } from "@playwright/test";

test("scroll depth follows the page and stops with motion preference", async ({ page }) => {
  await page.goto("/");
  const atmosphere = page.locator(".studio-atmosphere");
  const piece = atmosphere.locator(".signal-piece-one");
  await expect(atmosphere).toHaveAttribute("data-active", "true");
  const before = await piece.evaluate((node) => (node as HTMLElement).style.transform);
  await page.locator(".closing-note").scrollIntoViewIfNeeded();
  await expect.poll(() => piece.evaluate((node) => (node as HTMLElement).style.transform))
    .not.toBe(before);
  await page.getByRole("button", { name: "Pause motion", exact: true }).click();
  await expect(atmosphere).toHaveAttribute("data-active", "false");
  await page.getByRole("button", { name: "Quality lab", exact: true }).click();
  await expect(atmosphere).toHaveAttribute("data-active", "false");
});

test("3D rendering stops when paused, offscreen, and unmounted", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  // Observe real GPU submissions, without adding test-only state to the app.
  await page.addInitScript(() => {
    const state = window as unknown as { relayDrawCalls: number };
    state.relayDrawCalls = 0;
    for (const Context of [WebGLRenderingContext, WebGL2RenderingContext]) {
      const original = Context.prototype.drawElements;
      Context.prototype.drawElements = function (...args) {
        state.relayDrawCalls++;
        return original.apply(this, args);
      };
    }
  });
  const draws = () =>
    page.evaluate(
      () => (window as unknown as { relayDrawCalls: number }).relayDrawCalls,
    );
  const expectStopped = async () => {
    // A short sampling window verifies absence of work, not loading readiness.
    const before = await draws();
    await page.waitForTimeout(350);
    expect(await draws()).toBe(before);
  };
  await page.goto("/");
  await expect(page.locator(".scene-ready canvas")).toBeVisible();
  await expect.poll(draws).toBeGreaterThan(0);
  await page.getByRole("button", { name: "Pause motion", exact: true }).click();
  await expect(page.locator("html")).toHaveAttribute(
    "data-studio-motion",
    "off",
  );
  await page.mouse.move(650, 300);
  await expectStopped();
  await page
    .getByRole("button", { name: "Enable motion", exact: true })
    .click();
  const beforeResume = await draws();
  await expect.poll(draws).toBeGreaterThan(beforeResume);
  await page.locator(".closing-note").scrollIntoViewIfNeeded();
  await expect(page.locator(".scene")).not.toBeInViewport();
  await page.waitForTimeout(80); // allow IntersectionObserver delivery
  await expectStopped();
  await page.getByRole("button", { name: "Quality lab", exact: true }).click();
  await expect(page.locator(".scene canvas")).toHaveCount(0);
  await expectStopped();
  expect(errors).toEqual([]);
});

test("card depth settles on exit and respects changing motion preferences", async ({
  page,
}) => {
  await page.goto("/");
  const frame = page.locator(".prospect-frame").first();
  const card = frame.locator("button");
  const artwork = frame.locator(".prospect-art-depth");
  const accent = frame.locator(".art-secondary");
  await frame.scrollIntoViewIfNeeded();
  await expect(frame).toHaveCSS("opacity", "1");
  await expect(frame).toHaveCSS("transform", "none");
  const bounds = await frame.boundingBox();
  if (!bounds) throw new Error("The prospect card has no layout bounds.");
  const rotation = () =>
    artwork.evaluate((element) => {
      const matrix = new DOMMatrixReadOnly(getComputedStyle(element).transform);
      return Math.abs(matrix.m13) + Math.abs(matrix.m23);
    });
  await frame.hover({
    position: { x: bounds.width * 0.85, y: bounds.height * 0.2 },
  });
  await expect.poll(rotation).toBeGreaterThan(0.03);
  await expect.poll(() => accent.evaluate((node) => getComputedStyle(node).transform))
    .not.toBe("none");
  expect(
    await card.evaluate((element) => {
      const matrix = new DOMMatrixReadOnly(getComputedStyle(element).transform);
      return Math.abs(matrix.m13) + Math.abs(matrix.m23);
    }),
  ).toBe(0);
  await page.mouse.move(10, 10);
  await expect.poll(rotation).toBeLessThan(0.002);
  await frame.hover({
    position: { x: bounds.width * 0.8, y: bounds.height * 0.25 },
  });
  await expect.poll(rotation).toBeGreaterThan(0.03);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page.locator("html")).toHaveAttribute(
    "data-studio-motion",
    "off",
  );
  await expect.poll(rotation).toBeLessThan(0.002);
  await expect.poll(() => accent.evaluate((node) => getComputedStyle(node).transform))
    .toBe("none");
  await page.mouse.move(
    bounds.x + bounds.width * 0.2,
    bounds.y + bounds.height * 0.75,
  );
  await expect.poll(rotation).toBeLessThan(0.002);
  await card.focus();
  await page.keyboard.press("Enter");
  await expect(
    page
      .getByRole("region", { name: "Research result" })
      .getByRole("heading", { name: "Meridian", exact: true }),
  ).toBeVisible();
});

test("scrolling pauses GPU submissions and resumes without blocking the page", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const state = window as unknown as { relayDrawCalls: number };
    state.relayDrawCalls = 0;
    const original = WebGL2RenderingContext.prototype.drawElements;
    WebGL2RenderingContext.prototype.drawElements = function (...args) {
      state.relayDrawCalls++;
      return original.apply(this, args);
    };
  });
  await page.goto("/");
  await expect(page.locator(".scene-ready canvas")).toBeVisible();
  await expect(page.locator(".signal-visual")).toHaveAttribute(
    "data-scene-active",
    "true",
  );
  const sample = await page.evaluate(async () => {
    const state = window as unknown as { relayDrawCalls: number };
    let before = 0;
    await new Promise<void>((resolve) => {
      let step = 0;
      const interval = setInterval(() => {
        window.scrollBy({ top: 8, behavior: "instant" });
        if (++step === 4) before = state.relayDrawCalls;
        if (step === 14) {
          clearInterval(interval);
          resolve();
        }
      }, 40);
    });
    return { before, after: state.relayDrawCalls, scrollY: window.scrollY };
  });
  expect(sample.scrollY).toBeGreaterThan(50);
  expect(sample.after).toBe(sample.before);
  await expect(page.locator(".signal-visual")).toHaveAttribute(
    "data-scene-active",
    "true",
  );
  await expect
    .poll(() =>
      page.evaluate(
        () => (window as unknown as { relayDrawCalls: number }).relayDrawCalls,
      ),
    )
    .toBeGreaterThan(sample.after);
  await page.getByRole("button", { name: "Try a sample", exact: true }).click();
  await expect(
    page
      .getByRole("region", { name: "Research result" })
      .getByRole("heading", { name: "Meridian", exact: true }),
  ).toBeVisible();
});
