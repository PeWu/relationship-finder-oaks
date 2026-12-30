# Relationship Finder (`relationship-finder-oaks`)

Offline [OAKS v1](https://github.com/PeWu/oaks) visualization plugin that finds and visualizes blood and marital relationships between any two people in a family tree.

## Features

- **Two natural workflows:**
  - **Live selection tracking:** Person A stays anchored (defaults to the initial root person) while Person B updates automatically as you select people in other panes.
  - **Compare any two people:** Search and pick any Person A and Person B directly, or swap direction (`⇄`) in one click.
- **Blood, marital, and connection modes:**
  - **Blood + marriage:** Prioritizes blood kinship while also finding direct spouses and close in-law links (e.g. _wife's grandmother_, _brother-in-law_, _aunt's husband_).
  - **Blood only:** Common-ancestor (MRCA) paths with full vs. half detection, pedigree collapse awareness, and estimated shared DNA percentage.
  - **Any connection:** Shortest degrees-of-separation path across parent, child, and spouse links.
- **Pedigree collapse & adoption awareness:** Shows the shortest relationship by default with a clickable toggle to expand secondary blood paths, and renders adoptive/non-biological parent links (`hub` format) as dashed edges excluded from biological shared DNA.
- **Responsive diagram & sibling display styles:** Generation-aligned pan/zoom diagram on wide panes, automatic compact vertical step trail on narrow panes (`< 520px`), configurable sibling display (**Via parents** showing both shared parents, or **Direct link**), 15 locales, light/dark themes, and SVG, PNG, and printable HTML exports.

## Development

```bash
pnpm install
pnpm dev
```

Run checks before committing:

```bash
pnpm format:check
pnpm typecheck
pnpm test
pnpm build
pnpm validate
```
