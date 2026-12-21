const assert = require("node:assert/strict");
const test = require("node:test");
const { createElement: h } = require("react");
const { renderToStaticMarkup: render } = require("react-dom/server");
const ui = require("../dist");

test("action links use native navigation and the branded label", () => {
  const link = render(h(ui.ButtonLink, { href: "#org" }, "Details"));
  assert.match(link, /<a href="#org"/);
  assert.match(link, /text-action-label/);
});

test("segmented controls expose the current selection and label icon buttons", () => {
  const markup = render(h(ui.SegmentedControl, {
    label: "Theme", options: [{ label: "Light" }, { label: "Dark", iconOnly: true, content: "D" }],
    value: 1, onValueChange: () => assert.fail("Render must not change the selection"),
  }));
  assert.match(markup, /role="group" aria-label="Theme"/);
  assert.equal((markup.match(/aria-pressed="true"/g) || []).length, 1);
  assert.match(markup, /aria-pressed="true" aria-label="Dark"/);
});
