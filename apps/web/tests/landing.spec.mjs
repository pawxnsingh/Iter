import { test, expect } from "@playwright/test";
import tokens from "@iter/design-tokens/tokens.json" with { type: "json" };

const rgb = (hex) => "rgb(" + hex.slice(1).match(/../g).map(c => parseInt(c, 16)).join(", ") + ")";
const { dark, light } = tokens.themes;

test("landing page interactions", async ({ page }, info) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator("h1")).toHaveText(/Observe and optimize/);
  await expect(page.locator("#hero canvas").first()).toHaveAttribute(
    "data-engine",
    "three.js r160",
    { timeout: 15000 },
  );
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({ path: info.outputPath("hero.png") });
  for (const action of await page.locator("#hero .actions a").all()) {
    await action.click({ trial: true, timeout: 4000 });
  }
  if (info.project.name === "phone") await page.getByLabel("Open menu").click();
  await page.locator("nav .menuGroup button").first().click();
  await expect(page.locator(".dropdown")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator(".dropdown")).toHaveCount(0);
  await expect(page.locator("#hero a").first()).toHaveAttribute(
    "href",
    "https://weaveos.com/demo",
  );
  await page.locator(".task").first().click();
  await expect(page.locator(".console")).toContainText("Idempotency");
  await page.getByRole("button", { name: "Models", exact: true }).click();
  await expect(page.locator(".mode2")).toBeVisible();
  await page.locator(".stages button").nth(2).click();
  await expect(page.locator(".legend")).toContainText("3,940");
  await page.locator(".orb").click();
  await expect(page.locator("#skills article h3").first()).toHaveText(
    "Context management",
  );
  await expect(page.locator("#proof button")).toHaveText("Play");
  await page.locator("#proof button").click();
  await expect(page.locator("#proof button")).toHaveText("Pause");
  await page.locator("#proof button").click();
  await expect(page.locator("#proof button")).toHaveText("Play");
  await page.locator("footer .tabs button").first().click();
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  expect(errors).toEqual([]);
});
test("menu previews, all chart states, lessons and footer", async ({
  page,
}, info) => {
  await page.goto("/");
  if (info.project.name === "phone") await page.getByLabel("Open menu").click();
  for (const name of [
    "Observability",
    "Optimization",
    "Lab",
    "Enterprise",
    "Resources",
  ]) {
    const button = page.locator(".menuGroup>button").filter({ hasText: name });
    if (info.project.name === "phone") await button.click();
    else await button.hover();
    await expect(page.locator(".dropdown")).toBeVisible();
    for (const item of await page.locator(".dropdown>div>a").all()) {
      await item.hover();
      await expect(item).toHaveAttribute("data-hot", "true");
    }
    if (info.project.name === "phone")
      await page.getByRole("button", { name: /Back/ }).click();
  }
  await page.keyboard.press("Escape");
  for (const tab of await page.locator("#factory .tabs button").all()) {
    await tab.click();
    await expect(tab).toHaveAttribute("aria-pressed", "true");
  }
  for (const stage of await page.locator(".stages button").all()) {
    await stage.click();
    await expect(stage).toHaveAttribute("aria-expanded", "true");
  }
  for (const skill of await page
    .locator(".skillScene")
    .locator("..")
    .locator(".tabs button")
    .all()) {
    await skill.click();
    await expect(page.locator(".skillScene h3")).toHaveText(
      await skill.innerText(),
    );
  }
  await page.getByRole("button", { name: "Pause the token animation" }).click();
  await expect(
    page.getByRole("button", { name: "Play the token animation" }),
  ).toBeVisible();
  await page.locator("summary").click();
  await expect(page.locator(".langs a")).toHaveCount(16);
});
test("animated ribbon reacts to three ordered taps, scroll and hover", async ({
  page,
}, info) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.text().includes("Shader Error")) errors.push(m.text());
  });
  await page.goto("/");
  const stage = page.locator("#hero canvas").first().locator("..");
  await expect(stage).toHaveAttribute("data-color", dark.accent.toLowerCase());
  await expect(stage.locator("canvas").first()).toHaveAttribute(
    "data-engine",
    "three.js r160",
  );
  await page.waitForTimeout(2200);
  const box = await stage.boundingBox();
  await page.mouse.move(box.width * 0.5, box.y + box.height * 0.5);
  for (const f of [0.25, 0.5, 0.75])
    await page.mouse.click(box.width * f, box.y + box.height / 2);
  await expect(stage).toHaveAttribute("data-color", dark.selection.toLowerCase(), {
    timeout: 12000,
  });
  await page.mouse.wheel(0, 165);
  await expect
    .poll(() => page.evaluate(() => window.scrollY))
    .toBeGreaterThan(0);
  await page.screenshot({ path: info.outputPath("ribbon-blue.png") });
  expect(errors).toEqual([]);
});
test("Chapter charts, model wheel and pin controls", async ({ page }) => {
  await page.goto("/");
  const chart = page.locator(".dayChart");
  await chart.scrollIntoViewIfNeeded();
  await expect(chart.locator(".daySlot")).toHaveCount(96);
  await page.locator(".playButton").click();
  await expect(page.locator(".playButton")).toHaveAttribute(
    "aria-label",
    "Play",
  );
  await page.locator(".dayGroup").nth(2).hover();
  await expect(page.locator(".dayTip")).toContainText("Day");
  const dial = page.locator(".route");
  await dial.focus();
  await dial.press("ArrowRight");
  await expect(dial.locator("b")).toHaveAttribute(
    "aria-label",
    /DeepSeek V4.1 Flash/,
  );
  await dial.press("ArrowLeft");
  await expect(dial.locator("b")).toHaveAttribute("aria-label", /Haiku/);
  const globe = page.locator(".orb canvas");
  await globe.scrollIntoViewIfNeeded();
  await expect
    .poll(() =>
      globe.evaluate(
        (c) =>
          c.width > 0 &&
          c.width === c.height &&
          Math.abs(c.clientWidth - c.clientHeight) <= 1,
      ),
    )
    .toBe(true);
  await page.locator(".skillPin").nth(1).click();
  await expect(page.locator(".skillScene h3")).toHaveText("Context management");
  await page.locator(".skillPin").nth(1).press("ArrowRight");
  await expect(page.locator(".skillScene h3")).toHaveText("Parallelization");
  await page.locator(".editor .tabs button").last().click();
  await expect(page.locator(".editor mark.selected")).toContainText("twice");
});

test("Globe keyboard selection and footer controls", async ({ page }) => {
  await page.goto("/");
  const active = page.locator('.orb .skillPin[aria-pressed="true"]');
  await active.focus();
  await active.press("ArrowLeft");
  await expect(active).toHaveAttribute("aria-label", "Verification");
  await active.press("ArrowRight");
  await expect(active).toHaveAttribute("aria-label", "Planning");
  const footer = page.locator("footer");
  await footer.scrollIntoViewIfNeeded();
  for (const theme of ["Light", "Dark", "System"]) {
    const choice = footer.getByRole("button", { name: theme, exact: true });
    await choice.click();
    await expect(choice).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator("html")).toHaveAttribute(
      "data-theme",
      theme.toLowerCase(),
    );
  }
  await footer.locator("summary").click();
  await expect(footer.locator(".langs a").first()).toBeVisible();
  await footer.locator("summary").click();
  await expect(footer.locator(".langs a").first()).not.toBeVisible();
});

test("Iter identity, theme tokens and primary actions load together", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle(/Iter — AI observability/);
  await expect(page.locator("header .brand")).toHaveAccessibleName("Iter home");
  await expect(page.locator(".brand .iter-lockup").first()).toHaveCSS("mask-image", /iter-lockup-ink/);
  await expect(page.locator("footer .iter-mark")).toHaveCSS("mask-image", /iter-mark-ink/);
  await expect(page.locator("#hero .actions a").first()).toHaveCSS("background-color", rgb(dark.action));
  await page.emulateMedia({ colorScheme: "light" });
  await expect(page.locator("body")).toHaveCSS("background-color", rgb(light.background));
  await expect(page.locator("#hero .actions a").first()).toHaveCSS("background-color", rgb(light.action));
  await expect(page.getByRole("group", { name: "Factory view" })).toBeAttached();
});

// A changed data attribute alone doesn't prove that the shader used the new tint.
for (const renderer of ["WebGL", "canvas fallback"]) {
  test(`one accent override repaints the ${renderer} and footer gradient`, async ({ page }) => {
    if (renderer === "canvas fallback") {
      await page.addInitScript(() => {
        const original = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function (type, ...args) {
          if (type.includes("webgl")) return null;
          return original.call(this, type, ...args);
        };
      });
    }
    await page.goto("/");
    const stage = page.locator("#hero canvas").first().locator("..");
    const fallback = stage.locator("canvas").last();
    await expect(stage).toHaveAttribute("data-color", dark.accent.toLowerCase());
    if (renderer === "WebGL") await expect(fallback).toBeHidden();
    else await expect(fallback).toBeVisible();
    const gradient = () => page.locator("#close h2 i i").first()
      .evaluate(node => getComputedStyle(node).backgroundImage);
    const before = await gradient();
    const probe = "#12b949";
    await page.evaluate(value => {
      document.documentElement.style.setProperty("--iter-accent", value);
    }, probe);
    await expect(stage).toHaveAttribute("data-color", probe);
    expect(await gradient()).not.toBe(before);

    const png = await stage.screenshot();
    const greenRatio = await page.evaluate(async base64 => {
      const img = new Image();
      img.src = "data:image/png;base64," + base64;
      await img.decode();
      const canvas = document.createElement("canvas");
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext("2d");
      ctx.drawImage(img, 0, 0);
      const { data } = ctx.getImageData(0, 0, img.width, img.height);
      let count = 0;
      for (let i = 0; i < data.length; i += 4) {
        if (data[i+1] > Math.max(data[i], data[i+2]) + 30) count++;
      }
      return count / (img.width * img.height);
    }, png.toString("base64"));
    expect(greenRatio).toBeGreaterThan(0.08);
  });
}
