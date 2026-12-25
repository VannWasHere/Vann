/**
 * Where scrolling has turned the project box: 0 is the first project, 5 the
 * shipping label, and -1 to 0 the lid coming off. The scroll code (src/scroll/)
 * writes it; the Work section and the WebGL box read it.
 *
 * The position is null while nothing drives the page: before the scroll code has
 * loaded, under reduced motion, or on a very short screen. The box then answers
 * to its buttons only.
 *
 * Ships in the page bundle, so it must import neither Lenis nor three.js.
 */
export type ReelControls = {
  /** Scroll to the next or previous stop. */
  step(direction: 1 | -1): void
  /** Bring the page to a stop at once, while the box turns there by itself. False if it can't now. */
  settle(stop: number): boolean
}

type Listener = () => void

/** The shipping label, on the box's taped top */
const LABEL = 5

const listeners = new Set<Listener>()
let position: number | null = null
let jumped = false
let controls: ReelControls | null = null

export const reel = {
  get position() {
    return position
  },

  /** The last change was a jump (a page load, a cut), so there's no way there to animate. */
  get jumped() {
    return jumped
  },

  /** The stop nearest to where the page is scrolled. */
  stop: () => (position === null ? null : Math.max(0, Math.round(position))),

  /** The face the CSS box shows: its taped top until the lid is well open, then the stop. */
  face: () => (position !== null && position < -0.45 ? LABEL : reel.stop()),

  subscribe(listener: Listener) {
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
    }
  },

  step: (direction: 1 | -1) => controls?.step(direction),
  settle: (stop: number) => controls?.settle(stop) ?? false,

  /** For the scroll code: take over the box, or let go of it with null. */
  connect(next: ReelControls | null) {
    controls = next
    if (!next) reel.set(null)
  },

  set(next: number | null, jump = false) {
    if (next === position && !jump) return
    position = next
    jumped = jump
    for (const listener of listeners) listener()
  },
}
