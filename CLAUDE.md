# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with
code in this repository.

## Commands

pnpm only (pnpm-lock.yaml).

- `pnpm dev` — dev server at localhost:3000 (webpack, not turbopack). Keep it
  running while working; changes are reviewed locally before pushing.
- `pnpm build` — static export to `out/` plus image optimization
  (next-image-export-optimizer).
- `pnpm lint` / `pnpm lint:fix` — oxlint with `--deny correctness`.
- `pnpm typecheck` — `tsc --noEmit`.
- `pnpm format` / `pnpm format:check` — prettier (with the Tailwind
  class-sorting plugin).
- `pnpm preview` — serve the built `out/` directory.

No test suite. CI (`.github/workflows/deploy.yml`) runs `pnpm lint`,
`pnpm typecheck`, and `pnpm build` on every push to `main`, then deploys `out/`
to GitHub Pages. All three must pass locally before pushing to `main`. PRs get
an automatic Claude review (`claude-review.yml`) scoped by `REVIEW.md`:
accessibility, performance, design-system compliance, type safety.

## Architecture

Next.js 16 App Router, React 19, TypeScript, Tailwind 3, fully static
(`output: 'export'`, trailing slashes). Both kinds of page share one grid and
one type system (`.report-grid`, `.report-title`, `.paper` in globals.css), so
the site reads as a single publication:

1. **Homepage** (`src/app/page.tsx`) — composed from
   `src/features/home/sections/*` (Hero, About, Research; Favorites exists but
   is parked). The name is the title, the bio sits beside the photo, and each
   research entry sits beside its cover. Text lives in
   `src/features/home/content.tsx`. The earlier slime-mold background and its
   page transition were removed in December 2026 (recoverable from git
   history).

2. **Research report pages** (`src/app/research/[slug]/page.tsx`) — statically
   generated from two sources that must stay in sync by slug:
    - `src/features/research/content.tsx` — the registry. One `ResearchEntry`
      per project (title, context, cover, code/pdf/demo links, BibTeX). Order
      in the array is homepage display order, newest first. Adding a project
      starts here; the file's header comment documents the full workflow.
    - `src/content/research/<slug>.mdx` — the optional full report. Assets live
      in `public/projects/<slug>/`.

**MDX is deliberately not bundled.** Reports are read from disk and compiled at
build time with `@mdx-js/mdx` `evaluate` (the `@next/mdx` webpack loader
mis-resolves the react-server JSX runtime on next ≤16.2.10 — see the note in
`next.config.ts`). The component set available inside reports is defined in
`src/mdx-components.tsx` (Figure, TableFigure, ImageGrid); keep it small —
reports should be mostly prose, math (KaTeX via remark-math/rehype-katex), and
figures. `src/features/research/rehype-report-layout.ts` groups a compiled
report into sections and findings so the page can pair each piece of prose
with its figure or table; the grid rules are documented at "The report grid"
in globals.css.

The projects section is mid-rebuild: the old implementation was deleted
(preserved on branch `archive/projects-v1`), while its MDX reports remain in
`src/content/projects/` and assets in `public/projects/`. Untracked directories
(`_rewrites/`, `_new_proj/`, `ideas/`) are scratch material, not part of the
site.

## Design system

Defined in `src/app/globals.css` (tokens, `.paper` typography, the report grid,
link personalities) and `tailwind.config.ts`. The load-bearing rules:

- **Single light theme**: white background, black text. No grey, no dark mode.
  Accent colors appear only on interaction, never at rest; the one exception
  is the outlined fuchsia numbered section heads on report pages.
- **Three accents** with per-surface text-safe variants: fuchsia (`accent1`),
  chartreuse (`accent2`), cyan (`accent3`). Use `accent*-text` for colored text;
  `.section-fill` swaps the variables on black surfaces automatically. Palette
  hex digits are restricted to 0/2/8/B/C/D/F (no 6).
- **Semantic spacing only**: `inline`, `stack`, `inset`, `seam`, `gulf`, `chasm`
  (Fibonacci-derived, documented at the top of globals.css). Use `p-inset`,
  `py-seam`, `gap-stack`, … — a raw numeric spacing class is a bug.
- **Zero border radius** everywhere (only `rounded-full` is nonzero).
- **Fonts**: Helvetica (system face, Arial fallback) for titles and heads; XITS
  serif (`font-serif`) for all reading text, captions and tables; IBM Plex Mono
  for machinery (the running head, BibTeX); Calligra for the signature
  (`font-script`). Chomsky blackletter (`font-display`) is loaded only for the
  parked Favorites section.

## Writing and code style

`.cursor/rules/` holds the authoritative style rules; the important parts:

- **All prose** (MDX content, docs): no em dashes; no contrastive framing ("not
  X, but Y"); concise scientific register, active voice, no filler or
  promotional language.
- **Project MDX pages** (`src/content/projects/`): conventions in
  `.cursor/rules/project-pages.mdc` — header format, `<SectionDivider />` before
  `##`, `---` before `###`, Figure/ImageGrid usage, always alt text, uncounted
  captions.
- **Code**: straightforward over clever; no TODO/FIXME markers, no commented-out
  code, no speculative defensive logic. The TS/CSS in this repo does carry
  comments, but only design-rationale comments explaining non-obvious
  visual/system decisions — match that register and density, and never add
  narrating or change-justifying comments.
