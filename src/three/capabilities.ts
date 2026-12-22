/**
 * Decides how much 3D a device gets. Imported by the page bundle, so it must
 * never import three.js itself.
 *
 * URL overrides (handy for QA): ?no3d  ?force3d  ?motion=reduce  ?debug3d
 */
export type Tier = 'off' | 'low' | 'high'

export type Capabilities = {
  tier: Tier
  /** WebGL runs on the CPU (hardware acceleration is off): keep the pixel count low */
  software: boolean
  reducedMotion: boolean
  coarsePointer: boolean
  maxDpr: number
  textureSize: number
  anisotropy: number
  debug: boolean
}

type DeviceHints = Navigator & {
  deviceMemory?: number
  connection?: { saveData?: boolean }
}

let cached: Capabilities | null = null

function canCreateWebGL2(failIfMajorPerformanceCaveat: boolean) {
  try {
    const gl = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat })
    if (!gl) return false
    // Free the probe context right away; browsers cap how many can be alive
    gl.getExtension('WEBGL_lose_context')?.loseContext()
    return true
  } catch {
    return false
  }
}

/**
 * 'hardware' for a GPU-backed WebGL2 context. 'software' when the browser only
 * offers a CPU fallback — Brave or Chrome with hardware acceleration switched
 * off. The box and the monogram are light enough to render there too.
 */
function probeWebGL2(): 'hardware' | 'software' | null {
  if (canCreateWebGL2(true)) return 'hardware'
  return canCreateWebGL2(false) ? 'software' : null
}

export function detectCapabilities(): Capabilities {
  if (cached) return cached

  const params = new URLSearchParams(window.location.search)
  const device = navigator as DeviceHints
  const memory = device.deviceMemory ?? 8
  const cores = device.hardwareConcurrency || 8
  const coarsePointer = window.matchMedia('(pointer: coarse)').matches
  const reducedMotion =
    params.get('motion') === 'reduce' || window.matchMedia('(prefers-reduced-motion: reduce)').matches

  const webgl = params.has('no3d') ? null : probeWebGL2()
  const software = webgl === 'software'

  let tier: Tier
  if (!webgl) tier = 'off'
  else if (params.has('force3d')) tier = 'high'
  else if (device.connection?.saveData || memory < 2) tier = 'off'
  else if (software || coarsePointer || cores <= 4 || memory <= 4) tier = 'low'
  else tier = 'high'

  cached = {
    tier,
    software,
    reducedMotion,
    coarsePointer,
    // Every pixel costs CPU time on a software context
    maxDpr: software ? 1 : tier === 'high' ? 2 : 1.5,
    textureSize: tier === 'high' && !software ? 1024 : 640,
    anisotropy: software ? 1 : tier === 'high' ? 8 : 4,
    debug: params.has('debug3d'),
  }
  return cached
}
