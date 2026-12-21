import { test, expect } from "@playwright/test";

test.use({ reducedMotion: "no-preference" });
test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector(".routingWheel path");
  await page.mouse.move(1, 1);
});
async function center(item) {
  await item.evaluate((node) =>
    node.scrollIntoView({ block: "center", behavior: "instant" }),
  );
}
test("Factory reveal continues across hover, and the completed chart stays drawn", async ({
  page,
}) => {
  const chart = page.locator(".dayChart");
  await center(chart);
  const bars = chart.locator(".dayBar");
  const count = () =>
    bars.evaluateAll(
      (list) => list.filter((b) => +getComputedStyle(b).opacity > 0.98).length,
    );
  await expect.poll(count, { timeout: 2400 }).toBeGreaterThan(1);
  await chart.locator(".dayGroup").nth(0).hover();
  await expect(chart.locator(".dayTip")).toBeVisible();
  const before = await count();
  await page.mouse.move(1, 1);
  expect(await count()).toBeGreaterThanOrEqual(before);
  await expect.poll(count, { timeout: 4300 }).toBe(96);
  await chart.locator(".dayGroup").nth(3).hover();
  await chart.locator(".dayGroup").nth(1).hover();
  await page.mouse.move(1, 1);
  await expect(chart.locator(".dayTip")).toHaveCount(0);
  expect(await count()).toBe(96);
  await page.locator(".stages button").nth(1).click();
  await expect(page.locator(".stages button").nth(1)).toHaveAttribute(
    "aria-expanded",
    "true",
  );
  expect(await count()).toBe(96);
});
test("Routing advances through turns and settles between switches", async ({
  page,
}) => {
  const dial = page.locator(".route");
  await center(dial);
  await expect(dial.locator("small")).toHaveText("Turn 01");
  await expect(dial.locator("small")).toHaveText("Turn 02", { timeout: 2700 });
  await expect(dial.locator("b")).toHaveAttribute("aria-label", /DeepSeek/);
  await expect(dial.locator("small")).toHaveText("Turn 03", { timeout: 3100 });
  await expect(dial.locator("b")).toHaveAttribute("aria-label", /Opus/);
});
test("Footer tokens flip, pause in place and resume", async ({ page }) => {
  const strip = page.locator("footer .stamp button");
  await center(strip);
  await expect(strip.locator("ellipse")).toHaveCount(9);
  const pose = () =>
    strip
      .locator("ellipse")
      .evaluateAll((tokens) =>
        tokens.map((t) => [t.getAttribute("rx"), t.getAttribute("fill")]),
      );
  const start = await pose();
  await expect.poll(pose).not.toEqual(start);
  await strip.click();
  await expect(strip).toHaveAttribute("aria-pressed", "true");
  const held = await pose();
  await page.waitForTimeout(260);
  expect(await pose()).toEqual(held);
  await strip.click();
  await expect.poll(pose).not.toEqual(held);
});

test("Factory holds a selected view on hover and resumes the cycle on exit", async ({
  page,
}) => {
  const chart = page.locator(".dayChart");
  await center(chart);
  await page.locator("#factory .tabs button").nth(1).click();
  await chart.hover();
  await page.waitForTimeout(5300);
  await expect(chart).toHaveClass(/mode1/);
  await page.mouse.move(1, 1);
  await expect(chart).toHaveClass(/mode2/, { timeout: 8200 });
  await expect(chart.locator(".dayBar").first()).toHaveCSS("opacity", "1");
  await expect(chart.locator(".dayBar").last()).toHaveCSS("opacity", "1");
});
