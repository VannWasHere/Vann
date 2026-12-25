import { CubeUVReflectionMapping, DataTexture, DataUtils, HalfFloatType, LinearFilter, RGBAFormat, type Texture } from 'three'
import light from '../data/studio-light.json'

let texels: Uint16Array<ArrayBuffer> | null = null

/** Reads the map that scripts/bake-light.mjs packed: a white light, one number per texel. */
function unpack() {
  const steps = Uint8Array.from(atob(light.texels), (char) => char.charCodeAt(0))
  const unpacked = new Uint16Array(light.width * light.height * 4)
  let level = 0
  for (const { x, y, width, height, min, max } of light.levels) {
    // 256 steps on a log scale between the level's darkest and brightest texel
    const brightness = Uint16Array.from({ length: 256 }, (_, step) =>
      DataUtils.toHalfFloat(min * Math.pow(max / min, step / 255))
    )
    for (let row = 0; row < height; row++) {
      for (let column = 0; column < width; column++) {
        // Each step is stored as the difference from what the ones before it predict
        const i = level + row * width + column
        const left = column ? steps[i - 1] : 0
        const below = row ? steps[i - width] : 0
        const corner = column && row ? steps[i - width - 1] : 0
        steps[i] += left + below - corner
        const texel = ((y + row) * light.width + x + column) * 4
        unpacked[texel] = unpacked[texel + 1] = unpacked[texel + 2] = unpacked[texel + 3] = brightness[steps[i]]
      }
    }
    level += width * height
  }
  return unpacked
}

/**
 * Soft studio reflections. Baked ahead of time (npm run light), because having
 * three.js filter them on the spot freezes the page for most of a second.
 */
export function createEnvironment(): Texture {
  texels ??= unpack()
  const texture = new DataTexture(texels, light.width, light.height, RGBAFormat, HalfFloatType)
  texture.mapping = CubeUVReflectionMapping
  texture.minFilter = LinearFilter
  texture.magFilter = LinearFilter
  texture.needsUpdate = true
  return texture
}
