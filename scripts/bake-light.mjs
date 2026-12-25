/**
 * Bakes the studio light that the 3D scenes reflect to src/data/studio-light.json.
 *
 * three.js can filter its RoomEnvironment into a reflection map in the visitor's
 * browser, but compiling those filters freezes the page for most of a second,
 * right at the first scroll. The room never changes, so a local Chromium browser
 * does it once, here. src/three/environment.ts unpacks the result.
 *
 * Run: npm run light    (after a three.js upgrade that changes PMREMGenerator;
 * set CHROME_PATH to pick the browser)
 */
import { spawn } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { dirname, join, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { gzipSync } from 'node:zlib'
import { findBrowser } from './find-browser.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const THREE = resolve(ROOT, 'node_modules/three')
const OUT = resolve(ROOT, 'src/data/studio-light.json')

// The packed map keeps its sharpest level at the bottom and the soft ones in the
// last rows. The materials never ask for anything sharper than a 32-pixel face
// (roughness 0.155 and up), so those rows alone are a complete, smaller map.
const WIDTH = 336
const HEIGHT = 128
const LEVELS = [
  { x: 0, y: 0, width: 96, height: 64 },
  ...Array.from({ length: 7 }, (_, i) => ({ x: i * 48, y: 64, width: 48, height: 32 })),
]

/* ── Render in the browser ──────────────────────────────────────────────── */

const page = `<!doctype html>
<meta charset="utf-8" />
<script type="importmap">{ "imports": { "three": "/build/three.module.js", "three/addons/": "/examples/jsm/" } }</script>
<script type="module">
  try {
    const { PMREMGenerator, WebGLRenderer } = await import('three')
    const { RoomEnvironment } = await import('three/addons/environments/RoomEnvironment.js')
    const renderer = new WebGLRenderer()
    const target = new PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04)
    const texels = new Uint16Array(${WIDTH} * ${HEIGHT} * 4)
    renderer.readRenderTargetPixels(target, 0, target.height - ${HEIGHT}, ${WIDTH}, ${HEIGHT}, texels)
    await fetch('/light', { method: 'POST', body: texels })
  } catch (error) {
    await fetch('/failed', { method: 'POST', body: String(error) })
  }
</script>`

function render() {
  return new Promise((done, fail) => {
    const profile = mkdtempSync(join(tmpdir(), 'vann-light-'))
    let browser = null

    const finish = (settle, value) => {
      clearTimeout(timer)
      server.close()
      server.closeAllConnections()
      browser?.once('exit', () => rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }))
      browser?.kill()
      settle(value)
    }
    const timer = setTimeout(() => finish(fail, new Error('[light] the browser never answered')), 60_000)

    const server = createServer((request, response) => {
      if (request.method === 'POST') {
        const chunks = []
        request.on('data', (chunk) => chunks.push(chunk))
        request.on('end', () => {
          response.end()
          const body = Buffer.concat(chunks)
          if (request.url === '/light') finish(done, new Uint16Array(new Uint8Array(body).buffer))
          else finish(fail, new Error(`[light] ${body}`))
        })
        return
      }
      if (request.url === '/') return response.setHeader('Content-Type', 'text/html').end(page)
      const file = resolve(THREE, `.${request.url}`)
      try {
        if (!file.startsWith(THREE + sep)) throw new Error('outside three.js')
        response.setHeader('Content-Type', 'text/javascript').end(readFileSync(file))
      } catch {
        response.writeHead(404).end()
      }
    })

    server.listen(0, '127.0.0.1', () => {
      browser = spawn(
        findBrowser(),
        [
          '--headless=new',
          '--no-first-run',
          '--no-default-browser-check',
          `--user-data-dir=${profile}`,
          `http://127.0.0.1:${server.address().port}/`,
        ],
        { stdio: 'ignore' }
      )
      browser.once('error', (error) => finish(fail, error))
    })
  })
}

/* ── Pack ───────────────────────────────────────────────────────────────── */

function halfToNumber(half) {
  const exponent = (half >> 10) & 31
  const fraction = half & 1023
  return exponent ? (1 + fraction / 1024) * 2 ** (exponent - 15) : fraction * 2 ** -24
}

const texels = await render()

// The room is lit in plain white, so one number per texel is enough. Each level
// spreads its own range over 256 steps on a log scale, and each step is stored
// as the difference from what the texels before it predict, which gzips to half.
const bytes = []
const levels = LEVELS.map((level) => {
  const values = []
  for (let y = 0; y < level.height; y++) {
    for (let x = 0; x < level.width; x++) {
      const at = ((level.y + y) * WIDTH + level.x + x) * 4
      if (texels[at] !== texels[at + 1] || texels[at] !== texels[at + 2]) throw new Error('[light] the room is no longer grey')
      values.push(halfToNumber(texels[at]))
    }
  }
  const [min, max] = [Math.min(...values), Math.max(...values)]
  if (!(min > 0)) throw new Error('[light] the map has black or empty texels')

  const steps = values.map((value) => Math.round((Math.log(value / min) / Math.log(max / min)) * 255))
  steps.forEach((step, i) => {
    const inRow = i % level.width > 0
    const inColumn = i >= level.width
    const left = inRow ? steps[i - 1] : 0
    const below = inColumn ? steps[i - level.width] : 0
    const corner = inRow && inColumn ? steps[i - level.width - 1] : 0
    bytes.push((step - (left + below - corner)) & 255)
  })
  return { ...level, min: Number(min.toPrecision(6)), max: Number(max.toPrecision(6)) }
})

const json = `${JSON.stringify({ width: WIDTH, height: HEIGHT, levels, texels: Buffer.from(bytes).toString('base64') })}\n`
writeFileSync(OUT, json)
console.log(`studio-light.json  ${WIDTH}×${HEIGHT}  ${(gzipSync(json).length / 1024).toFixed(1)} kB gzip`)
