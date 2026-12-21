# Iter design tokens

This package supplies CSS custom properties and resolved JSON for the Iter web app. The optional base stylesheet applies document defaults. Fonts and components live in separate packages.

Add `"@iter/design-tokens": "workspace:*"` to a consuming workspace. Import the stylesheet once. The optional Geist fonts live in [@iter/brand](../brand).

```css
@import "@iter/design-tokens/tokens.css";
```

Dark is the default. Set `data-theme="light"` or `data-theme="dark"` on the document root or a subtree. For a non-CSS consumer, read `themes.dark` or `themes.light` from `@iter/design-tokens/tokens.json`. Each token name below takes the CSS prefix `--iter-`.

## Tailwind CSS 4

The web app uses the Tailwind entry point. It includes the underlying tokens, so import it once after Tailwind.

```css
@import "tailwindcss";
@import "@iter/design-tokens/tailwind.css";
```

Load `@iter/brand/fonts.css` in the root layout. The app starts with `data-theme="dark"` on the root. To switch the app, change that attribute to `light`. The `dark:` variant follows the root. For nested themes, use semantic utilities directly so they resolve at the nearest theme boundary.

| Use | Utilities |
| --- | --- |
| Panel | `bg-surface text-foreground border border-border rounded-panel shadow-sm` |
| Accent action | `bg-accent text-on-accent hover:bg-accent-hover active:bg-accent-pressed` |
| Session status | `text-agent-running`, `text-agent-awaiting-approval`, `text-agent-failed` |
| Code review | `text-review-blocking`, `bg-diff-added-bg text-diff-added-text` |
| Typography | `font-sans text-body`, `font-mono text-code` |
| Responsive grid | `grid grid-cols-iter gap-gutter px-page max-w-content` |
| Targets and icons | `min-h-target-touch`, `size-icon-md` |
| Motion and depth | `transition-colors duration-fast ease-iter`, `z-dialog shadow-lg` |

Use named durations for reduced motion support. The breakpoints come from JSON at generation time. Other theme values use CSS variables and respond at runtime.

## Color and interaction

Keep the two-slash brand mark separate from the icon set. Royal Blue `#2449D8` is the brand fill in both themes. The `accent-text` role switches to Ice Blue `#9DBAFF` on dark surfaces.

| Purpose | Roles | Usage |
| --- | --- | --- |
| Neutral surfaces | `background`, `surface`, `elevated` | Pair with `text` and `muted`. |
| Interactive rows | `surface-hover`, `surface-pressed`, `surface-selected` | Indicate selection with a check or marker too. |
| Disabled controls | `surface-disabled`, `text-disabled` | Keep the disabled state explicit in markup. |
| Primary action | `action`, `action-hover`, `action-pressed` | Use `on-action` throughout. |
| Brand action | `accent`, `accent-hover`, `accent-pressed` | Use `on-accent`. Add `accent-border` to distinguish the fill on dark surfaces. |
| Links | `link`, `link-hover` | Keep inline links underlined. |
| Borders | `border`, `border-control`, `border-hover` | Reserve the subtle border for decorative dividers. |
| Text selection | `selection-bg`, `selection-text` | Apply both colors together. The older `selection` token remains available. |
| Feedback | `info`, `success`, `warning`, `critical` | Pair each with its matching `-bg` and a visible message. |

Use `focus-ring` with `focus-width` (2px) and `focus-offset` (3px) on neutral surfaces. Leave room for the outline. Preserve native focus indicators and system colors in forced-colors mode. Use a 24px minimum target and a 44px touch target even when the glyph is small.

## Agent sessions and code review

Use these roles for status text and icons on neutral panels. Always include the status in words. Paused and awaiting approval share a color but require different actions. Fork and resume are commands, so they have no persistent state color.

| Session label | Token | Suggested Lucide glyph |
| --- | --- | --- |
| Queued | `agent-queued` | Clock |
| Starting | `agent-starting` | Loader |
| Running | `agent-running` | Activity |
| Awaiting input | `agent-awaiting-input` | MessageCircleQuestion |
| Awaiting approval | `agent-awaiting-approval` | ShieldQuestionMark |
| Paused | `agent-paused` | Pause |
| Recovering | `agent-recovering` | RefreshCw |
| Completed | `agent-completed` | CircleCheck |
| Failed | `agent-failed` | CircleX |
| Cancelled | `agent-cancelled` | Ban |

Use `review-blocking`, `review-warning`, `review-suggestion` and `review-note` for findings. Label the severity separately from the session outcome. A completed review can still contain blocking findings.

## Editor, diff and terminal

- Use `editor-bg`, `editor-text`, `editor-gutter`, `editor-caret` and `editor-active-line` for the editor. Use the `type-code-*` scale for monospace content.
- Map highlighter scopes to `syntax-comment`, `syntax-keyword`, `syntax-string`, `syntax-number`, `syntax-function`, `syntax-type`, `syntax-variable`, `syntax-operator`, `syntax-punctuation` and `syntax-constant`. Fall back to `editor-text`.
- Use `diff-added`, `diff-removed` and `diff-changed` with the suffixes `-bg` and `-text`. Keep change markers visible. Syntax colors are checked against all three line fills.
- Use `terminal-bg`, `terminal-text`, `terminal-cursor`, `ansi-*` and `ansi-bright-*`. The 16 ANSI foregrounds target the default terminal background. Custom foreground/background combinations need their own checks.

## Type, icons and layout

Type uses `type-[style]-[property]` with size, line-height, weight, tracking and family. Use Geist for UI text and Geist Mono for code, paths and commands. Spacing uses a 4px unit, so `space-3` is 12px.

Use Lucide outlines as the reference for product icons. This package does not install an icon library. Use `currentColor`, rounded `icon-linecap` and `icon-linejoin`, and a consistent rendered stroke width. Mark decorative icons as hidden from assistive technology and give icon-only controls an accessible name.

| Role | Size | Stroke |
| --- | --- | --- |
| Inline marker | `icon-xs` 12px | `icon-stroke-sm` 1.5px |
| Dense control | `icon-sm` 16px | `icon-stroke-sm` 1.5px |
| Default | `icon-md` 20px | `icon-stroke` 1.7px |
| Prominent | `icon-lg` 24px or `icon-xl` 32px | `icon-stroke-lg` 2px |

CSS updates `grid-columns`, `grid-gutter`, `page-inset` and `content-max` automatically. Use the JSON breakpoints for tools that generate media queries. CSS variables cannot serve as media query conditions.

| Minimum width | Columns | Gutter | Page inset | Content maximum |
| --- | ---: | ---: | ---: | ---: |
| Base | 4 | 12px | 16px | 100% |
| 48rem | 8 | 16px | 24px | 100% |
| 64rem | 12 | 24px | 32px | 100% |
| 80rem | 12 | 24px | 48px | 90rem |

## Depth and motion

Use `shadow-sm` for raised controls, `shadow-md` for menus and `shadow-lg` for dialogs. Pair modal dialogs with the `overlay` scrim. Within a stacking context the order is `z-base`, `z-sticky`, `z-dropdown`, `z-overlay`, `z-dialog`, `z-popover`, `z-toast`, `z-tooltip`.

Use `press` (80ms) for direct feedback, `fast` (140ms) for hover, `enter` (200ms) with `ease-out`, `exit` (120ms) with `ease-in`, and `expand` (280ms) with `ease-in-out`. Reserve `handoff` (420ms) for larger transitions. Reduced motion sets all durations to zero. Avoid waiting for a transition event to finish a state change. Keep progress understandable when animation is disabled.

## Maintenance

Edit [tokens.json](./tokens.json), then run these commands from this directory.

```sh
node generate.mjs
node --test tokens.test.mjs
```

Commit the generated [tokens.css](./tokens.css) and [tailwind.css](./tailwind.css) with the source. The generator refreshes linked roles in the resolved JSON and emits CSS variable references. Edit the palette or unlinked theme entries directly. Change the links in [generate.mjs](./generate.mjs) if a role should become independent. Tests cover theme parity, generated output, breakpoints, reduced motion and contrast on the documented backgrounds. The thresholds are 4.5 to 1 for text and 3 to 1 for control outlines and carets. Check actual components separately when they are built.

## Marketing and application surfaces

Use `divider` for fine separators and `border-control` for inputs. Use `action-label` on the neutral marketing action. The `hover` duration is 240ms and follows the reduced-motion setting. The landing page supports `data-theme="system"` in addition to explicit light and dark preferences.

For new data visualizations, use `chart-primary` to emphasize one series, `chart-secondary` for a second series, `chart-comparison` for the reference and `chart-grid` for decorative lines. Label values directly and add patterns or shape differences where color alone would carry meaning. The landing illustrations use [art.css](./art.css) for tints, chart series, material highlights and typography. Their accent comes from `palette["royal-blue"]` through `--iter-accent`. The animation clocks use [motion.mjs](./motion.mjs). Keep the matching formulas for factory bars in sync by passing the timing values to CSS from the component.
