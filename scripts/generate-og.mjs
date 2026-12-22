/**
 * Renders the share image that links to the site unfurl with (Open Graph and
 * X cards) to public/og.png: an HTML card set in the site's own type,
 * screenshotted by a local Chromium browser (Chrome, Edge or Brave) and
 * recompressed with sharp. vite.config.ts versions its URL by content, so
 * social networks fetch the new card after it changes.
 *
 * Run: npm run og    (set CHROME_PATH to pick the browser)
 */
import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import sharp from 'sharp'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const read = (path) => readFileSync(resolve(ROOT, path))
const content = JSON.parse(read('src/data/content.json'))
const MARK = JSON.parse(read('src/data/monogram.json'))
const { width: WIDTH, height: HEIGHT, path: IMAGE_PATH } = content.meta.image
const OUT = resolve(ROOT, 'public', `.${IMAGE_PATH}`)

// The file the site preloads: Instrument Sans with its width and weight axes
const FONT = read('node_modules/@fontsource-variable/instrument-sans/files/instrument-sans-latin-standard-normal.woff2')

const BROWSERS = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/BraveSoftware/Brave-Browser/Application/brave.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
]
const browser = BROWSERS.find((path) => path && existsSync(path))
if (!browser) throw new Error('[og] no Chromium browser found. Set CHROME_PATH to Chrome, Edge or Brave.')

const escapeHtml = (value) => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

/* ── The card ───────────────────────────────────────────────────────────── */

// The V-dot mark, cropped to its own bounds
const { box } = MARK
const xs = [...MARK.v.points.map(([x]) => x), box.x + box.size]
const ys = [...MARK.v.points.map(([, y]) => y), box.y + box.size]
const [left, top] = [Math.min(...xs), Math.min(...ys)]
const [markWidth, markHeight] = [Math.max(...xs) - left, Math.max(...ys) - top]
const mark = `<svg class="mark" viewBox="${left} ${top} ${markWidth} ${markHeight}" aria-hidden="true">
  <path d="M${MARK.v.points.map(([x, y]) => `${x} ${y}`).join('L')}Z" fill="${MARK.v.color}"/>
  <rect x="${box.x}" y="${box.y}" width="${box.size}" height="${box.size}" fill="${box.color}"/>
</svg>`

const { hero } = content
const [firstName, ...lastName] = hero.name.split(' ')

const html = `<!doctype html>
<html lang="en">
<meta charset="utf-8" />
<style>
  @font-face {
    font-family: 'Instrument Sans';
    src: url(data:font/woff2;base64,${FONT.toString('base64')}) format('woff2');
    font-weight: 400 700;
    font-stretch: 75% 100%;
  }
  * { margin: 0; }
  html, body { width: ${WIDTH}px; height: ${HEIGHT}px; overflow: hidden; }
  body {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 64px;
    box-sizing: border-box;
    padding: 0 76px;
    background: #0b0b0a;
    color: #efece4;
    font-family: 'Instrument Sans', sans-serif;
    -webkit-font-smoothing: antialiased;
  }
  /* The hero's headline: condensed caps with a red box for a full stop */
  h1 {
    font-size: 176px;
    font-stretch: 75%;
    font-weight: 640;
    line-height: 0.86;
    letter-spacing: -0.012em;
    text-transform: uppercase;
  }
  h1 span { display: block; }
  h1 i { display: inline-block; width: 0.19em; height: 0.19em; margin-left: 0.04em; background: #ef4444; }
  p {
    margin-top: 44px;
    color: #b5b2a9;
    font-size: 42px;
    font-weight: 540;
    line-height: 1.12;
    letter-spacing: -0.028em;
  }
  .mark { flex: none; height: 292px; width: ${((292 * markWidth) / markHeight).toFixed(1)}px; margin-top: 18px; }
</style>
<body>
  <main>
    <h1><span>${escapeHtml(firstName)}</span><span>${escapeHtml(lastName.join(' '))}<i></i></span></h1>
    <p>${escapeHtml(hero.role)}<br />in ${escapeHtml(hero.location)}</p>
  </main>
  ${mark}
</body>
</html>
`

/* ── Screenshot and compress ────────────────────────────────────────────── */

const dir = mkdtempSync(join(tmpdir(), 'vann-og-'))
try {
  const page = join(dir, 'card.html')
  const shot = join(dir, 'card.png')
  writeFileSync(page, html)
  execFileSync(
    browser,
    [
      '--headless=new',
      '--disable-gpu',
      '--hide-scrollbars',
      '--no-first-run',
      '--no-default-browser-check',
      `--user-data-dir=${join(dir, 'profile')}`,
      '--force-device-scale-factor=1',
      `--window-size=${WIDTH},${HEIGHT}`,
      // Lets the inline font load before the shot
      '--virtual-time-budget=4000',
      `--screenshot=${shot}`,
      pathToFileURL(page).href,
    ],
    { stdio: 'ignore', timeout: 60_000 }
  )

  const { width, height } = await sharp(shot).metadata()
  if (width !== WIDTH || height !== HEIGHT) throw new Error(`[og] screenshot is ${width}×${height}, expected ${WIDTH}×${HEIGHT}`)

  const png = await sharp(shot).png({ compressionLevel: 9, effort: 10, palette: true, quality: 100 }).toBuffer()
  writeFileSync(OUT, png)
  console.log(`${IMAGE_PATH.slice(1)}  ${WIDTH}×${HEIGHT}  ${(png.length / 1024).toFixed(1)} kB  (rendered with ${browser})`)
} finally {
  rmSync(dir, { recursive: true, force: true })
}
