import { test, expect } from "@playwright/test";

// Exercise the space reserved by desktop scrollbars, including narrow windows.
test.use({
  launchOptions: {
    ignoreDefaultArgs: ["--hide-scrollbars"],
    args: ["--disable-features=OverlayScrollbar", "--enable-unsafe-swiftshader"],
  },
});

test("responsive cards and document width", async ({ page }, info) => {
  test.setTimeout(90000);
  await page.goto("/");
  await page.evaluate(() => document.fonts.ready);
  const issues = [];
  const widths =
    info.project.name === "desktop"
      ? [1024, 1152, 1265, 1440, 1920]
      : [320, 360, 390, 430, 760, 761, 768, 900];
  for (const width of widths) {
    await page.setViewportSize({ width, height: 850 });
    await page.waitForTimeout(100);
    const problems = await page.evaluate(() => {
      const list = [];
      const { clientWidth, scrollWidth } = document.documentElement;
      if (scrollWidth > clientWidth)
        list.push(["page overflow", scrollWidth - clientWidth]);
      for (const selector of ["#routing .route", ".footTop .field"]) {
        if (selector === ".footTop .field" && !matchMedia("(max-width: 760px)").matches) continue;
        const { left, right } = document.querySelector(selector).getBoundingClientRect();
        if (Math.abs(left) > 1 || Math.abs(right - clientWidth) > 1)
          list.push([selector, left, right, clientWidth]);
      }
      for (const el of document.querySelectorAll(
        "article button, article a, .editor .tabs, .reading .result,#engineering .tokenBars, .command, .task, .benchmark",
      )) {
        const box = el.getBoundingClientRect(),
          clip = el.closest("article")?.getBoundingClientRect();
        if (
          clip &&
          box.width &&
          box.height &&
          (box.bottom > clip.bottom + 1 ||
            box.right > clip.right + 1 ||
            box.left < clip.left - 1)
        )
          list.push([
            el.className,
            el.innerText.slice(0, 15),
            Math.round(box.bottom - clip.bottom),
            Math.round(box.right - clip.right),
          ]);
      }
      return list;
    });
    if (problems.length) issues.push([width, problems]);
  }
  expect(issues).toEqual([]);
});
