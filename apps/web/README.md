# Iter web

Run `pnpm install --frozen-lockfile` at the repository root, then `pnpm --filter web dev`. The root route renders the landing page. Its styles are scoped to the page so they do not restyle application screens.

## Shared packages

- `@iter/brand` owns the name, slash mark, wordmark, fonts and favicon. The Next favicon links to the package ICO.
- `@iter/design-tokens` owns the theme, typography, spacing, illustration palette, motion and shared base styles.
- `@iter/ui` supplies action links and segmented controls.
- `@iter/landing` owns the sections, copy, metadata, links, media, responsive layouts, SVG paths, canvas geometry and interactions. Three.js and GSAP are dependencies of that package.

## Changing the accent

Edit `palette["royal-blue"]` in `packages/design-tokens/tokens.json` and run `pnpm --filter @iter/design-tokens build`. Commit the resolved JSON and generated CSS together. Check the light and dark contrast tests when adjusting text or focus colors.

To preview a different accent in a running browser, set `--iter-accent` on the document root. The ribbon, its fallback, illustration tints, spend chart and footer gradient respond immediately. Remove the override to restore the package value. Status colors and alternative ribbon colors have separate semantic tokens.

## Verification

```sh
pnpm --filter @iter/design-tokens test
pnpm --filter @iter/ui test
pnpm --filter web test:landing
pnpm --filter web lint
pnpm --filter web build
pnpm --filter web exec playwright install chromium
pnpm --filter web test:e2e
```

Browser tests start the production build on local port 4243. They cover desktop and phone interactions, keyboard controls, theme persistence and layouts from 320px through 1920px.

## Before publication

The current landing page preserves the reference's marketing content for visual comparison. Customer names, attributed quotes, usage numbers, benchmarks, security and compliance statements, and agency credits describe the reference product. Confirm or replace them for Iter before launch.

Sign-in, demo, pricing, social, legal, product and customer links still point to the reference destinations. The package installation example still names the real reference package. Review the destinations in `Landing.jsx`, `menus.jsx` and `data.mjs` under `packages/landing/src` before publishing. The root route requests no indexing while this content is in place.
