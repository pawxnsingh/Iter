import { test, expect } from "@playwright/test";

test("Routing copy and skill highlights preserve the example layout", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: async (text) => {
          window.lastCopy = text;
        },
      },
    });
  });
  await page.goto("/");
  await page.evaluate(() => document.fonts.ready);
  const command = page.getByRole("button", { name: "Copy install command" });
  await command.scrollIntoViewIfNeeded();
  const code = command.locator("code");
  const offset = () =>
    code.evaluate(
      (el) =>
        el.getBoundingClientRect().left -
        el.parentElement.getBoundingClientRect().left,
    );
  const initial = await offset();
  await command.click();
  await expect(command.getByRole("status")).toContainText("Copied");
  expect(await page.evaluate(() => window.lastCopy)).toBe(
    await code.textContent(),
  );
  expect(await offset()).toBe(initial);
  const editor = page.locator("#skills .editor");
  for (const [choice, text] of [
    ["Question the output", "charge the customer twice"],
    ["Add your own call", "Keep automatic retries"],
  ]) {
    const tab = editor.getByRole("button", { name: choice });
    await tab.click();
    await expect(tab).toHaveAttribute("aria-pressed", "true");
    await expect(editor.locator("mark.selected")).toContainText(text);
  }
  const stamp = await page.locator("footer .stamp").boundingBox();
  const selector = await page.locator("footer .langs summary").boundingBox();
  expect(selector.y).toBeGreaterThanOrEqual(stamp.y + stamp.height);
});
