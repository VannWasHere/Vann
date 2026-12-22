/**
 * Generates every icon from the V-dot geometry in src/data/monogram.json:
 *
 *   public/favicon.svg            vector favicon (modern browsers)
 *   public/favicon.ico            16/32/48 px (legacy browsers, search results)
 *   public/apple-touch-icon.png   180 px, opaque (iOS rounds the corners itself)
 *   public/icon-192.png, -512.png web manifest, opaque with the mark inside the
 *                                 maskable safe zone
 *
 * No image dependencies: shapes are rasterised analytically with 4×4
 * supersampling and encoded as PNG with zlib.
 *
 * Run: npm run icons
 */
import { deflateSync } from 'node:zlib'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const PUBLIC = resolve(ROOT, 'public')
const MARK = JSON.parse(readFileSync(resolve(ROOT, 'src/data/monogram.json'), 'utf8'))

const CANVAS = MARK.canvas
const PLATE = '#0e0e0c'
const PLATE_RADIUS = 14
const SUPERSAMPLE = 4

/** Small icons get a slightly larger mark; the manifest icons keep it inside the maskable safe zone. */
const ZOOM = { favicon: 1.18, touch: 1.04, manifest: 0.92 }

const rgb = (hex) => [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16))
const PLATE_RGB = rgb(PLATE)
const V_RGB = rgb(MARK.v.color)
const BOX_RGB = rgb(MARK.box.color)

/* ── Geometry ───────────────────────────────────────────────────────────── */

function inPolygon(x, y, poly) {
  let inside = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i]
    const [xj, yj] = poly[j]
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside
  }
  return inside
}

const { box } = MARK
const inBox = (x, y) => x >= box.x && x <= box.x + box.size && y >= box.y && y <= box.y + box.size

/** Signed distance to the rounded plate. Negative inside. */
function plateDistance(x, y) {
  const half = CANVAS / 2
  const dx = Math.abs(x - half) - (half - PLATE_RADIUS)
  const dy = Math.abs(y - half) - (half - PLATE_RADIUS)
  return Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0) - PLATE_RADIUS
}

/* ── Rasteriser ─────────────────────────────────────────────────────────── */

/**
 * @param {number} size output size in px
 * @param {{ zoom: number, rounded: boolean }} options rounded plate with a
 *   transparent surround, or an opaque full-bleed square
 */
function render(size, { zoom, rounded }) {
  const rgba = Buffer.alloc(size * size * 4)
  const scale = CANVAS / size
  const samples = SUPERSAMPLE * SUPERSAMPLE
  const half = CANVAS / 2

  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      let plate = 0
      let v = 0
      let red = 0
      for (let sy = 0; sy < SUPERSAMPLE; sy++) {
        for (let sx = 0; sx < SUPERSAMPLE; sx++) {
          const x = (px + (sx + 0.5) / SUPERSAMPLE) * scale
          const y = (py + (sy + 0.5) / SUPERSAMPLE) * scale
          if (rounded && plateDistance(x, y) > 0) continue
          plate++
          // The mark is zoomed about the centre of the canvas
          const mx = half + (x - half) / zoom
          const my = half + (y - half) / zoom
          if (inBox(mx, my)) red++
          else if (inPolygon(mx, my, MARK.v.points)) v++
        }
      }

      const o = (py * size + px) * 4
      const cover = plate / samples
      if (cover === 0) continue
      // Mark colours are mixed over the plate, then the plate's own coverage is the alpha
      const mix = (i) => (PLATE_RGB[i] * (plate - v - red) + V_RGB[i] * v + BOX_RGB[i] * red) / plate
      rgba[o] = Math.round(mix(0))
      rgba[o + 1] = Math.round(mix(1))
      rgba[o + 2] = Math.round(mix(2))
      rgba[o + 3] = Math.round(cover * 255)
    }
  }
  return rgba
}

/* ── PNG / ICO encoders ─────────────────────────────────────────────────── */

const CRC_TABLE = Int32Array.from({ length: 256 }, (_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c
})

function crc32(buf) {
  let c = 0xffffffff
  for (const byte of buf) c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

function chunk(type, data) {
  const length = Buffer.alloc(4)
  length.writeUInt32BE(data.length)
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(body))
  return Buffer.concat([length, body, crc])
}

function png(size, rgba) {
  const stride = size * 4
  const raw = Buffer.alloc((stride + 1) * size)
  for (let y = 0; y < size; y++) rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride)
  const header = Buffer.alloc(13)
  header.writeUInt32BE(size, 0)
  header.writeUInt32BE(size, 4)
  header[8] = 8 // bit depth
  header[9] = 6 // RGBA
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

function ico(entries) {
  const header = Buffer.alloc(6)
  header.writeUInt16LE(1, 2) // type: icon
  header.writeUInt16LE(entries.length, 4)
  const directory = Buffer.alloc(16 * entries.length)
  let offset = header.length + directory.length
  entries.forEach(({ size, data }, i) => {
    const o = i * 16
    directory[o] = size
    directory[o + 1] = size
    directory.writeUInt16LE(1, o + 4) // colour planes
    directory.writeUInt16LE(32, o + 6) // bits per pixel
    directory.writeUInt32LE(data.length, o + 8)
    directory.writeUInt32LE(offset, o + 12)
    offset += data.length
  })
  return Buffer.concat([header, directory, ...entries.map((entry) => entry.data)])
}

/* ── SVG ────────────────────────────────────────────────────────────────── */

function svg(zoom) {
  const half = CANVAS / 2
  const path = `M${MARK.v.points.map(([x, y]) => `${x} ${y}`).join('L')}Z`
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${CANVAS} ${CANVAS}">
  <rect width="${CANVAS}" height="${CANVAS}" rx="${PLATE_RADIUS}" fill="${PLATE}"/>
  <g transform="translate(${half} ${half}) scale(${zoom}) translate(${-half} ${-half})">
    <path d="${path}" fill="${MARK.v.color}"/>
    <rect x="${box.x}" y="${box.y}" width="${box.size}" height="${box.size}" fill="${MARK.box.color}"/>
  </g>
</svg>
`
}

/* ── Build ──────────────────────────────────────────────────────────────── */

mkdirSync(PUBLIC, { recursive: true })
const written = []
const write = (name, data) => {
  writeFileSync(resolve(PUBLIC, name), data)
  written.push(`${name.padEnd(22)} ${String(data.length).padStart(6)} bytes`)
}

write('favicon.svg', svg(ZOOM.favicon))
write(
  'favicon.ico',
  ico([16, 32, 48].map((size) => ({ size, data: png(size, render(size, { zoom: ZOOM.favicon, rounded: true })) })))
)
write('apple-touch-icon.png', png(180, render(180, { zoom: ZOOM.touch, rounded: false })))
for (const size of [192, 512]) write(`icon-${size}.png`, png(size, render(size, { zoom: ZOOM.manifest, rounded: false })))

console.log(written.join('\n'))
