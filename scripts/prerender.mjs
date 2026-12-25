/**
 * Static site generation. Runs after the client and SSR builds:
 *   1. renders every page with the SSR bundle (dist-ssr/entry-server.js)
 *   2. injects the markup into the built HTML templates in dist/
 *   3. preloads the display font that the hero headline (the LCP) uses
 *   4. strips JS from pages that are fully static (the 404); on the others, a
 *      script that fails to load turns the scroll scenes' layout off
 *   5. writes robots.txt and sitemap.xml for the indexed pages
 *
 * Run: npm run build (this is its last step)
 */
import { execFileSync } from 'node:child_process'
import { readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const DIST = resolve(ROOT, 'dist')
const SSR_DIR = resolve(ROOT, 'dist-ssr')

const PAGES = [
  { id: 'home', file: 'index.html', indexed: true },
  { id: 'projects', file: 'projects/index.html', indexed: true },
  { id: 'notFound', file: '404.html', staticOnly: true },
]

const { meta } = JSON.parse(await readFile(resolve(ROOT, 'src/data/content.json'), 'utf8'))

// Latin subset of Instrument Sans with both axes (wdth + wght)
const DISPLAY_FONT = /^instrument-sans-latin-standard-normal-[\w-]+\.woff2$/

const { render } = await import(pathToFileURL(resolve(SSR_DIR, 'entry-server.js')).href)

const assets = await readdir(resolve(DIST, 'assets'))
const font = assets.find((file) => DISPLAY_FONT.test(file))
if (!font) throw new Error('[prerender] display font not found in dist/assets')
const preload = `<link rel="preload" href="/assets/${font}" as="font" type="font/woff2" crossorigin />`

for (const page of PAGES) {
  const path = resolve(DIST, page.file)
  let html = await readFile(path, 'utf8')

  if (!html.includes('<!--app-html-->')) throw new Error(`[prerender] ${page.file} has no <!--app-html--> marker`)

  // Function replacers, so a "$&" or "$'" in the copy is inserted literally
  const markup = render(page.id)
  html = html.replace('<!--app-html-->', () => markup).replace('<!--preload-->', () => preload)

  if (page.staticOnly) {
    html = html
      .replace(/<script type="module"[^>]*><\/script>\s*/g, '')
      .replace(/<link rel="modulepreload"[^>]*>\s*/g, '')
      .replace(/<!-- Only pulls in the stylesheet[^>]*-->\s*/g, '')
  } else {
    html = html.replace('<script type="module"', `<script type="module" onerror="document.documentElement.dataset.motion='reduce'"`)
  }

  await writeFile(path, html)
  console.log(`prerendered  ${page.file.padEnd(22)} ${(html.length / 1024).toFixed(1)} kB`)
}

// ── robots.txt and sitemap.xml ─────────────────────────────────────────────
// Every deploy is a commit, so the last commit's date is when the pages last
// changed. Without git (a bare source tree), lastmod is left out.
let lastmod = null
try {
  lastmod = execFileSync('git', ['log', '-1', '--format=%cs'], { cwd: ROOT, encoding: 'utf8', stdio: 'pipe' }).trim() || null
} catch {
  // no git history available
}

const urls = PAGES.filter((page) => page.indexed).map((page) => new URL(meta.pages[page.id].path, meta.siteUrl).href)
const sitemap = [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ...urls.map((loc) => `  <url><loc>${loc}</loc>${lastmod ? `<lastmod>${lastmod}</lastmod>` : ''}</url>`),
  '</urlset>',
  '',
].join('\n')

await writeFile(resolve(DIST, 'sitemap.xml'), sitemap)
await writeFile(resolve(DIST, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${new URL('/sitemap.xml', meta.siteUrl).href}\n`)
console.log(`wrote        sitemap.xml (${urls.length} pages${lastmod ? `, lastmod ${lastmod}` : ''}) and robots.txt`)

await rm(SSR_DIR, { recursive: true, force: true })
