# AGENTS.md

## Cursor Cloud specific instructions

### Overview

Mostro is a Japanese manga (4-koma) viewer built with **Astro**, **Vue 3**, **Tailwind CSS v4**, and **DaisyUI v5**. It is a fully static site with no database or external services. All manga assets (~893 images across ~397 episodes) are stored in `src/assets/manga/`.

### Commands

Standard commands are documented in `README.md` and `package.json`:

- **Dev server**: `pnpm dev` — starts at `localhost:4321`
- **Build**: `pnpm build` — outputs to `./dist/`
- **Preview**: `pnpm preview` — preview production build

### Notes

- **No dedicated lint script exists.** The project does not include `@astrojs/check` or `typescript` in `package.json`, so `pnpm astro check` will prompt to install them interactively. Avoid running it in non-interactive environments unless those deps are added first.
- **pnpm build scripts warning**: After `pnpm install`, pnpm warns about ignored build scripts for `esbuild`, `sharp`, and `workerd`. The dev server and build still work correctly without approving them, since esbuild and sharp ship prebuilt binaries and workerd is only needed for Cloudflare Workers deployment.
- **Cloudflare adapter is commented out** in `astro.config.mjs`. The project builds as a static site by default.
- **The viewer is client-side.** `pnpm build` outputs only a few static routes (`/`, `/viewer`, and the `/manga.json` data endpoint); all ~396 episodes / ~894 images in `src/assets/manga/` are navigated at runtime by the Vue viewer via `?page=<n>` rather than pre-rendered as separate pages.
- **Viewer images are converted to WebP at build time** (`getViewerEpisodes()` in `src/lib/mangaData.ts`, via `sharp`). The first `pnpm build` takes about 2 minutes for ~2,800 files; later builds reuse `node_modules/.astro`. The original JPEGs are still published because `/manga.json` and the viewer's fallback use them.
