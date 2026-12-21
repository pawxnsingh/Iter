import { readFileSync, readdirSync } from "node:fs";
import test from "node:test";
import assert from "node:assert/strict";
import { playLogoCut } from "@iter/brand/logo/cut.mjs";
import { layout, pose, stages, columns } from "@iter/landing/motion";
import { logos, names, stories, skills } from "@iter/landing/data";
test("Ribbon spans each frame after the entrance", () => {
  for (const w of [320, 375, 768, 1265, 1440, 1920, 2560, 3440]) {
    const frame = layout(w, Math.max(240, Math.min(640, w * 0.32)));
    const p = Array.from({ length: frame.count }, (_, i) =>
      pose(i, frame, 1, 0, 0),
    );
    p.forEach((item) => (item.x *= frame.pitch));
    assert(p[0].x < -w / 2 && p.at(-1).x > w / 2);
    for (let i = 1; i < p.length; i++)
      assert(p[i].x > p[i - 1].x && Object.values(p[i]).every(Number.isFinite));
  }
});
test("Entrance settles and scrolling turns every blade by 170 degrees per screen", () => {
  const f = layout(1265, 410);
  const a = pose(12, f, 1, 0, 0);
  assert.equal(a.arrival, 1);
  assert.equal(pose(12, f, 0, 0, 0).arrival, 0);
  assert.equal(pose(12, f, 1, 0, 1).angle - a.angle, 170);
});
test("All factory views select the correct days and retain the total", () => {
  assert.equal(
    stages.reduce((n, s) => n + s[1], 0),
    6770,
  );
  for (let m = 0; m < 3; m++)
    for (let group = -1; group < 5; group++) {
      let bars = columns(m, group);
      assert.equal(
        bars.filter((b) => b.active).length,
        group === -1 ? 96 : [27, 11, 11, 27, 20][group],
      );
      assert.equal(
        bars.filter((b) => b.active).reduce((sum, b) => sum + b.price, 0),
        group < 0 ? 6770 : stages[group][1],
      );
      assert(
        bars.every(
          (b) => Math.abs(b.shares.reduce((a, v) => a + v, 0) - 1) < 0.000001,
        ),
      );
      assert(
        bars.every(
          (b) => b.height > 0 && b.height <= 1 && b.split >= 0 && b.split <= 1,
        ),
      );
    }
});
test("Logo and demo records are complete", () => {
  assert.equal(logos.length, 10);
  assert.equal(names.length, logos.length);
  assert.equal(new Set(stories.map((s) => s[3])).size, 7);
  assert.equal(new Set(skills.map((s) => s[0])).size, 6);
});
test("Daily totals and weighted model and autonomy percentages agree with the legend", () => {
  const days = columns(0, -1);
  assert.equal(
    days.reduce((sum, d) => sum + d.dollars[1], 0),
    1800,
  );
  assert.equal(
    days.reduce((sum, d) => sum + d.dollars[0], 0),
    4970,
  );
  for (const [mode, targets] of [
    [1, [45, 26, 16, 13]],
    [2, [30, 44, 26]],
  ]) {
    const data = columns(mode, -1);
    targets.forEach((value, i) =>
      assert.equal(
        Math.round(
          (data.reduce((sum, d) => sum + d.shares[i] * d.price, 0) * 100) /
            6770,
        ),
        value,
      ),
    );
  }
});

test("the route delegates its visual design to the workspace packages", () => {
  const app = new URL("../app/", import.meta.url);
  const files = readdirSync(app, { recursive: true });
  for (const file of files.filter(name => /\.(css|[jt]sx?)$/.test(name))) {
    const source = readFileSync(new URL(file, app), "utf8");
    assert.doesNotMatch(source, /#[\da-f]{3,8}\b|\b(?:rgb|hsl)a?\(|\d(?:px|rem|ms)\b|\bstyle=|\bclassName="/i, file);
    if (file.endsWith(".css")) {
      assert.equal(source.replace(/@(import|source)\s+"[^"]+";/g, "").trim(), "", file);
    }
  }
});

test("landing paint comes from defined tokens across CSS, canvas and WebGL", () => {
  const src = new URL("./", import.meta.resolve("@iter/landing"));
  const css = ["tokens", "art"].map(name => readFileSync(
    new URL(import.meta.resolve(`@iter/design-tokens/${name}.css`)), "utf8",
  )).join("\n");
  const declarations = new Set([...css.matchAll(/(--iter-[\w-]+):/g)].map(match => match[1]));
  for (const name of readdirSync(src).filter(name => /\.(jsx|mjs|css)$/.test(name))) {
    const source = readFileSync(new URL(name, src), "utf8");
    assert.doesNotMatch(source, /#[\da-f]{3,8}\b|\b(?:rgb|hsl)a?\(/i, name);
    for (const [, ref] of source.matchAll(/var\((--iter-[\w-]+)/g)) {
      assert.ok(declarations.has(ref), `${name} uses missing ${ref}`);
    }
  }
});

test("the logo finishes both slashes before replay and resets on cancellation", () => {
  const mark = new EventTarget();
  let active = false, plays = 0, reduced = false, keyboard = false;
  Object.assign(mark, {
    ownerDocument: { defaultView: { matchMedia: () => ({ matches: reduced }) } },
    hasAttribute: () => active,
    setAttribute(key, value) {
      assert.equal(key, "data-iter-cut");
      assert.equal(value, "once");
      active = true;
      plays++;
    },
    removeAttribute() { active = false; },
  });
  const currentTarget = { querySelector: () => mark, matches: () => keyboard };
  const enter = (type = "pointerenter") => playLogoCut({ type, currentTarget });
  const finish = (pseudoElement, type = "animationend") =>
    mark.dispatchEvent(Object.assign(new Event(type), { pseudoElement }));

  enter("focus");
  assert.equal(plays, 0);
  enter();
  finish("::before");
  enter();
  assert.equal(plays, 1);
  assert.equal(active, true);
  finish("::after");
  assert.equal(active, false);
  keyboard = true;
  enter("focus");
  assert.equal(plays, 2);
  reduced = true;
  finish("::after", "animationcancel");
  enter();
  assert.equal(active, false);
  assert.equal(plays, 2);
});
