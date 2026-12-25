import type { CSSProperties } from 'react'

/**
 * How long each scroll scene holds the screen, in svh. The sections lay
 * themselves out with these numbers (src/scenes.css), so the page has its full
 * height before any script runs. src/scroll/ measures the result and only needs
 * the proportions.
 */

/** Home: the headline's full stop swells into a lid, the lid is cut, then it opens. */
export const OPENING = { zoom: 100, cut: 25, open: 75 }

/** Home: one turn of the project box, and the pause after the last one. */
export const REEL = { turn: 62, rest: 25 }

/** Contact: the red pulls back into the dot of the question mark. */
export const ARRIVAL = { zoom: 95, rest: 15 }

/** Who gets the scenes. The `cine` variant in src/scenes.css has the same query. */
export const CINE = 'screen and (scripting: enabled) and (prefers-reduced-motion: no-preference) and (min-height: 30rem)'

export const total = (scene: Record<string, number>) => Object.values(scene).reduce((sum, length) => sum + length, 0)

/** Scene lengths as custom properties for a section's style attribute */
export const lengths = (scene: Record<`--${string}`, number>) =>
  Object.fromEntries(Object.entries(scene).map(([name, length]) => [name, `${length}svh`])) as CSSProperties
