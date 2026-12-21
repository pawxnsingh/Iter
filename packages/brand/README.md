# Iter // Visual identity

Use **Iter** in text and the lowercase wordmark in the supplied artwork. The two equal forward slashes represent the coding and review agents. Keep the horizontal ends, angle and gap fixed.

- Leave at least a quarter of the symbol height clear on all sides.
- Use the complete logo from 54 px wide. Use the symbol alone from 16 px.
- Use Chalk on Ink and Ink on Chalk. Royal Blue (#2449D8) defines the glass ribbon and blue logo. On Ink, use Chalk or Ice Blue (#9DBAFF) for the mark and small text. On Chalk, use Ink or Royal Blue.
- Use Geist for text and Geist Mono for code, paths and commands. The variable fonts and their license are in the fonts folder.
- Use the transparent ribbon and contour artwork as decorative assets. Keep text on a plain surface.

## Use in a workspace

Add `"@iter/brand": "workspace:*"` to the consuming package's dependencies.
Load the local fonts once in the global stylesheet.

```css
@import "@iter/brand/fonts.css";
```

Use `@iter/brand/logo/iter-mark-royal-blue.svg` for the symbol on light surfaces and
`@iter/brand/logo/iter-lockup-chalk.svg` for the full logo on dark surfaces.
The [logo directory](./logo) includes PNGs, favicons and app icons.
The [artwork directory](./artwork) includes the mobile and desktop ribbons.

See [design tokens](../design-tokens) for CSS variables and theme colors.

Import `@iter/brand/identity.css` to use the original vector paths as monochrome masks. Use `iter-lockup` for the horizontal wordmark and `iter-mark` for the double slash. Both inherit currentColor. Put the accessible name on the containing link and mark the decorative span as hidden from assistive technology.

### Original Cut

Load the design tokens before the identity stylesheet. In a client component,
import `playLogoCut` from `@iter/brand/logo/cut.mjs` and pass it to the home
link's `onPointerEnter` and `onFocus`. The link must contain an `iter-lockup`
or square `iter-mark` span. Each entry plays once, including touch and keyboard
entry. The wordmark stays still. Leave the handlers off static marks.

During real loading, use a square `iter-mark` with `data-iter-cut="loop"`
inside a named status element. The route fallback in `@iter/landing/loading`
is an example. Both modes stay static with reduced motion or forced colors.
