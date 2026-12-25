export const clamp = (value: number, min = 0, max = 1) => Math.min(max, Math.max(min, value))
/** How far `value` has come from one point to another, 0 to 1. */
export const progress = (value: number, from: number, to: number) => clamp((value - from) / (to - from))
export const easeInOut = (t: number) => t * t * (3 - 2 * t)
export const easeOut = (t: number) => 1 - (1 - t) ** 3

/** One element of a scene. Scenes only start on pages that have them, so a missing one is a mistake. */
export function find<T extends HTMLElement = HTMLElement>(selector: string, root: ParentNode = document) {
  const element = root.querySelector<T>(selector)
  if (!element) throw new Error(`[scroll] ${selector} is missing`)
  return element
}

export const findAll = <T extends HTMLElement = HTMLElement>(selector: string, root: ParentNode = document) => [
  ...root.querySelectorAll<T>(selector),
]

/** Where an element starts on the page. Not for sticky or transformed ones: they move. */
export const pageTop = (element: Element) => element.getBoundingClientRect().top + window.scrollY

/** Drops the inline styles a scene wrote. */
export function clear(elements: HTMLElement[], ...properties: string[]) {
  for (const element of elements) for (const property of properties) element.style.removeProperty(property)
}

export type Square = { x: number; y: number; size: number }

/**
 * The camera move of both bookends: dive into a small square until it fills the
 * stage. The zoom is exponential, so it feels like a steady speed, and
 * everything turns around the same point, as it would for a camera.
 */
export function dive(t: number, from: Square, to: Square) {
  const full = to.size / from.size
  const zoom = full ** t
  const travelled = (zoom - 1) / (full - 1)
  return {
    /** What surrounds the square: scale it around the square by `zoom`, then move it by x and y */
    zoom,
    x: (to.x - from.x) * travelled,
    y: (to.y - from.y) * travelled,
    /** The square, drawn full size: its scale, and how far its centre still is from the end */
    scale: zoom / full,
    left: (from.x - to.x) * (1 - travelled),
    top: (from.y - to.y) * (1 - travelled),
  }
}
