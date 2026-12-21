import { test, expect } from "@playwright/test";
import tokens from "@iter/design-tokens/tokens.json" with { type: "json" };

test("home link plays one staggered cut and the footer stays still", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  await expect(page.locator("#hero canvas").first()).toHaveAttribute("data-engine", /three/);
  const link = page.locator("header .bar > .brand");
  const logo = link.locator(".iter-lockup");
  const before = await logo.boundingBox();
  await link.hover();
  await expect(logo).toHaveAttribute("data-iter-cut", "once");
  const timing = await logo.evaluate(node => node.getAnimations().map(animation => {
    const { delay, duration, iterations } = animation.effect.getTiming();
    return [delay, duration, iterations];
  }));
  const sweep = parseFloat(tokens.motion["cut-sweep"]);
  const stagger = parseFloat(tokens.motion["cut-stagger"]);
  expect(timing.sort((a, b) => a[0] - b[0])).toEqual([[0, sweep, 1], [stagger, sweep, 1]]);
  await expect(logo).not.toHaveAttribute("data-iter-cut");
  expect(await logo.boundingBox()).toEqual(before);
  const footer = page.locator(".footTop .brand .iter-mark");
  await footer.hover();
  await expect(footer).not.toHaveAttribute("data-iter-cut");
});

test("home link respects reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.locator("#hero canvas").first()).toHaveAttribute("data-engine", /three/);
  const link = page.locator("header .bar > .brand");
  await link.hover();
  await expect(link.locator(".iter-lockup")).not.toHaveAttribute("data-iter-cut");
});
