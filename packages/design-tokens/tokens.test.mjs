import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { render, renderTailwind, resolveTheme, tokens } from "./generate.mjs";

test("the published CSS matches the token source", () => {
  const css = readFileSync(new URL("tokens.css", import.meta.url), "utf8");
  assert.equal(css, render(), "Run node generate.mjs after editing tokens.json");
  assert.deepEqual(Object.keys(tokens.themes.dark).sort(), Object.keys(tokens.themes.light).sort());
  assert.equal(Object.keys(tokens.themes.dark).filter(k => k.startsWith("ansi-")).length, 16);
});

test("every duration is disabled with reduced motion", () => {
  const durations = Object.entries(tokens.motion).filter(([, value]) => value.endsWith("ms"));
  assert.deepEqual(tokens.reducedMotion, Object.fromEntries(durations.map(([k]) => [k, "0ms"])));
});

test("breakpoints are ordered and every layout defines the same properties", () => {
  const { breakpoints, layout } = tokens;
  assert.deepEqual(Object.keys(layout), ["base", ...Object.keys(breakpoints)]);
  let prev = 0;
  for (const [size, min] of Object.entries(breakpoints)) {
    assert.match(min, /^\d+(\.\d+)?rem$/);
    assert.ok(parseFloat(min) > prev);
    prev = parseFloat(min);
    assert.deepEqual(Object.keys(layout[size]).sort(), Object.keys(layout.base).sort());
  }
});

function luminance(hex) {
  assert.match(hex, /^#[0-9a-f]{6}$/i);
  const [r, g, b] = hex.slice(1).match(/../g).map(pair => {
    const c = parseInt(pair, 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

for (const [mode, theme] of Object.entries(tokens.themes)) {
  test(`${mode} contrast for text, agent states, controls, code and terminal`, t => {
    const failures = [];
    let count = 0;
    const keys = prefix => Object.keys(theme).filter(name => name.startsWith(prefix));
    function check(foregrounds, backgrounds, minimum = 4.5) {
      for (const fg of foregrounds) {
        for (const bg of backgrounds) {
          const a = luminance(theme[fg]);
          const b = luminance(theme[bg]);
          const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
          if (ratio < minimum) failures.push(`${fg} on ${bg} = ${ratio.toFixed(2)} < ${minimum}`);
          count++;
        }
      }
    }
    const panels = ["background", "surface", "elevated", "surface-hover", "surface-selected", "surface-pressed"];
    check(["text", "muted", "link", "link-hover", "accent-text", "success", "info", "warning", "critical", ...keys("agent-"), ...keys("review-")], panels);
    check(["border-control", "border-hover", "focus-ring", "accent-border"], panels, 3);
    check(["text-disabled"], ["surface-disabled"]);
    check(["selection-text"], ["selection-bg"]);
    check(["action-label"], ["action"]);
    check(["chart-primary", "chart-comparison", "chart-secondary"], ["background", "surface"], 3);
    for (const role of ["action", "accent"]) {
      check(["on-" + role], [role, role + "-hover", role + "-pressed"]);
    }
    for (const role of ["info", "success", "warning", "critical"]) {
      check([role, "text"], [role + "-bg"]);
    }
    const lines = ["editor-bg", "editor-active-line"];
    for (const kind of ["added", "removed", "changed"]) {
      const bg = `diff-${kind}-bg`;
      lines.push(bg);
      check([`diff-${kind}-text`], [bg, "editor-bg"]);
    }
    check(["editor-text", "editor-gutter", ...keys("syntax-")], lines);
    check(["editor-caret"], lines, 3);
    check(["terminal-text", ...keys("ansi-")], ["terminal-bg"]);
    check(["terminal-cursor"], ["terminal-bg"], 3);
    t.diagnostic(`${count} color pairs tested`);
    assert.equal(failures.length, 0, failures.join("\n"));
  });
}

test("the Tailwind entry point is current and only references defined tokens", () => {
  const file = import.meta.resolve("@iter/design-tokens/tailwind.css");
  const tailwind = readFileSync(new URL(file), "utf8");
  assert.equal(tailwind, renderTailwind(), "Run node generate.mjs to update tailwind.css");
  const css = render();
  for (const [, name] of tailwind.matchAll(/var\((--iter-[\w-]+)\)/g)) {
    assert.ok(css.includes(name + ":"), `Missing token ${name}`);
  }
  for (const key of Object.keys(tokens.themes.dark)) {
    assert.ok(tailwind.includes(`var(--iter-${key})`), `Missing mapping for ${key}`);
  }
});

test("the published JSON resolves all linked palette and theme roles", () => {
  const published = JSON.parse(readFileSync(new URL("tokens.json", import.meta.url), "utf8"));
  assert.deepEqual(published, tokens, "Regenerate the resolved tokens after a palette change");
  const palette = { ...tokens.palette, "royal-blue": tokens.palette.focus };
  for (const mode of ["light", "dark"]) {
    const theme = resolveTheme(mode, palette, tokens.themes[mode]);
    assert.equal(theme.accent, palette["royal-blue"]);
    assert.equal(theme["chart-primary"], theme["accent-text"]);
    assert.equal(theme.link, palette[mode === "light" ? "royal-blue" : "ice-blue"]);
  }
});
