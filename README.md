# Vann — portfolio

Personal site of Justine Donovan (Vann). Industrial-editorial design ("Shipped"),
prerendered static pages, and two real-time 3D pieces built with three.js: the
extruded **V monogram** in the hero and **the box** — a shipping carton with a
project on each face that you can drag, spin and open.

Built performance-first:

- **Static HTML for every page.** A build-time prerender step (React
  `renderToString`) writes the markup, so content paints before any JavaScript
  runs; the client then hydrates. The 404 page ships no JS at all.
- **Scroll scenes in about 10 kB.** [Lenis](https://github.com/darkroomengineering/lenis)
  smooths the wheel and a few small files draw the scenes. They load after the page
  works, and the browser does the pinning. See [Scroll scenes](#scroll-scenes).
- **3D loads last and idles at zero.** three.js is a separate lazy chunk that is
  only fetched after the visitor first interacts. Each scene renders on demand:
  when nothing moves, or the canvas is off-screen, no frames are drawn.
- **Small assets.** Self-hosted variable fonts (one preloaded), AVIF/WebP
  screenshots with intrinsic sizes, and icons served from a single SVG sprite
  instead of JavaScript.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Dev server at http://localhost:5173 (pages render client-side) |
| `npm run build` | Icon sprite → type-check → client build → SSR build → prerender into `dist/` |
| `npm run preview` | Serves `dist/` like Vercel does (redirects, 404 page) |
| `npm run check:budget` | Fails if any bundle, image or font grows past its budget |
| `npm run images` | Optimises screenshots in `assets/projects/` (see below) |
| `npm run sprite` | Rebuilds the icon sprite from `src/data/icons.json` |
| `npm run icons` | Regenerates the favicons from `src/data/monogram.json` |
| `npm run og` | Redraws the image that shared links show (`public/og.png`) |
| `npm run light` | Rebakes the light the 3D scenes reflect (`src/data/studio-light.json`), if a three.js upgrade changes it |
| `npm run lint` | ESLint |

## Editing content

All copy lives in `src/data/`:

- `content.json` — every heading, label and paragraph, plus page titles and
  descriptions (`meta`). Set `meta.siteUrl` once the domain is final to emit
  canonical and Open Graph URLs.
- `projects.json` — every project, in the order the pages show them. `group`
  picks the section on `/projects/` (`current`, `client`, `games` or `side`),
  `status` is one of the keys under `work.status` in `content.json`, and
  `"box": true` puts a project on a face of the 3D box (five at most; the sixth
  face is the archive label).
- `experience.json`, `skills.json` — the tracking history and the toolbox.
- `icons.json` — which icon each tech name or skill uses (react-icons names).

### Adding a project

1. Add an entry to `projects.json` with a `slug` of its own.
2. If there's a picture, save it as `assets/projects/<slug>.png` (or
   `.jpg`/`.webp`), 1600×1000 or 1600×900, and describe it in the entry's `alt`.
3. Run `npm run images`. This writes AVIF + WebP files to `public/img/projects/`
   and updates `src/data/images.json`; commit both.

The build stops with a message if a slug is used twice, a group or status doesn't
exist, or a picture has no `alt`. Client work without a picture is shown as a
sealed box, so leave the picture out when a client's screens aren't public. A side
project without one gets a small box with its initials.

## Scroll scenes

The page follows one red box. The full stop in the headline swells into a red lid,
the lid opens onto the project box, scrolling turns the box, a red parcel travels
down the experience line, and Contact ends on the dot of its question mark. On the
projects page, current work stacks like sheets, the sealed boxes come in a row at a
time, and the games run past sideways.

- `src/lib/scenes.ts` sets how long each scene holds the screen. `src/scenes.css`
  turns that into tall tracks with `position: sticky` stages, so the page has its
  full height before any script runs.
- `src/scroll/engine.ts` runs Lenis and draws every scene for the exact scroll
  position. Nothing runs while the page is still. Phones keep their native scroll,
  as Lenis recommends, and the scenes ease after the finger.
- `src/scroll/scenes/` has one file per scene. `measure()` reads the layout,
  `render()` only writes styles, and `dispose()` takes them off again.
- Reduced motion, no JavaScript and very short screens get plain sections. Put
  layout that belongs to a scene behind the `cine` variant.
- Hide things with `opacity`, not `visibility`: the Tab key and screen readers must
  be able to go back to them.
- Don't put CSS gradients on something that a scene moves or scales. Chrome on
  Windows stops for up to a fifth of a second the first time it draws one.

## 3D notes

- `src/three/Stage.ts` — renderer, render-on-demand loop, adaptive resolution.
- `src/three/capabilities.ts` — picks a tier per device (`off` / `low` / `high`).
  Devices without hardware WebGL2, with Save-Data on, or with very little memory
  get the static poster instead, which works the same way (← → buttons, case files).
- `src/three/scenes/monogram.ts`, `src/three/scenes/projectCube.ts` — the scenes.
  Box face textures are drawn on a canvas at runtime (`src/three/textures/`).
- The scenes are built one at a time, in a pause in the scrolling, and the one on
  screen goes first (`inTurn` in `src/lib/schedule.ts`).
- The light they reflect is baked into `src/data/studio-light.json`. Working it out
  in the browser froze the page for almost a second.

URL flags for testing: `?debug3d` (fps / draw-call overlay; a scene at rest
should read 0 fps), `?no3d` (force the fallback), `?force3d`, `?motion=reduce`
(plain sections, no scroll scenes).

## Deploys and CI

- **Deploys** come from Vercel's Git integration: every push gets a Preview
  deployment, and pushes to `main` deploy to Production. No secrets are needed
  in GitHub.
- **CI** (`.github/workflows/ci.yml`) runs on every push: `npm ci`,
  `npm run build` and `npm run check:budget`. A red check means the site no
  longer builds or has grown past its performance budget.
