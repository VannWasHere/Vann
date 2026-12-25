import Lenis from 'lenis'

export type Frame = {
  /** How far the page is scrolled, in px */
  y: number
  /** The page jumped here (a load, a resize, a cut): show the end state, don't animate to it */
  jump: boolean
}

export type Scene = {
  /** Read the layout. Runs at the start and whenever the page changes size. */
  measure(): void
  /** Write the styles for a scroll position. Must not read layout. */
  render(frame: Frame): void
  /** Where to scroll to see an element that a scene moves around. Null if it isn't in this scene. */
  locate?(target: Element): number | null
  /** Take every inline style off again. */
  dispose(): void
}

/** Wheel smoothing: lower glides for longer. Lenis's own default is 0.1. */
const LERP = 0.09
/** Touch smoothing (per second) and how far, in screens, scenes may trail the finger */
const TOUCH_GLIDE = 11
const TOUCH_LAG = 0.12

/**
 * Runs the scroll scenes. Lenis smooths the wheel and trackpad; every frame it
 * moves the page, the scenes are drawn for that exact position, so the two never
 * drift apart. Nothing runs while the page is still.
 */
export function createEngine(scenes: Scene[]) {
  // Phones scroll natively, as Lenis recommends. There it gets a target that never
  // fires: its own touch listeners would make each swipe wait for the main thread.
  const touchOnly = !window.matchMedia('(any-pointer: fine)').matches

  const lenis = new Lenis({
    lerp: LERP,
    autoRaf: true,
    eventsTarget: touchOnly ? document.createElement('div') : window,
    // The case file and the menu scroll on their own
    prevent: (node) => node.matches('dialog, [popover]'),
  })

  let shown = window.scrollY
  let jumping = false
  let frame = 0
  let last = 0

  const render = (y: number, jump: boolean) => {
    shown = y
    for (const scene of scenes) scene.render({ y, jump })
  }

  // Swipes: the scenes ease towards the page, which gives a flick the same glide
  // as Lenis gives the wheel
  const glide = (now: number) => {
    const dt = last ? Math.min((now - last) / 1000, 0.05) : 1 / 60
    last = now
    const y = window.scrollY
    const lag = window.innerHeight * TOUCH_LAG
    const next = Math.min(y + lag, Math.max(y - lag, y + (shown - y) * Math.exp(-TOUCH_GLIDE * dt)))
    const resting = Math.abs(next - y) < 0.3
    frame = resting ? 0 : requestAnimationFrame(glide)
    if (resting) last = 0
    render(resting ? y : next, false)
  }

  lenis.on('scroll', () => {
    if (jumping || !touchOnly) render(lenis.animatedScroll, jumping)
    else if (!frame) frame = requestAnimationFrame(glide)
  })
  // A finger on the screen always wins over a scroll the page started
  const onTouch = () => lenis.reset()
  if (touchOnly) window.addEventListener('touchstart', onTouch, { passive: true })
  // So does Tab: the browser has just scrolled to the next element, so don't glide on to an old goal.
  // Captured, to run before a scene's own focus handling.
  const onFocus = (event: FocusEvent) => {
    if (lenis.isScrolling === 'smooth' && (event.target as Element).matches(':focus-visible')) lenis.reset()
  }
  window.addEventListener('focusin', onFocus, true)

  // ── Layout ───────────────────────────────────────────────────────────────
  let queued = 0
  const measure = () => {
    queued = 0
    for (const scene of scenes) scene.measure()
    render(window.scrollY, true)
  }
  const remeasure = () => {
    if (!queued) queued = requestAnimationFrame(measure)
  }
  let width = window.innerWidth
  const onResize = () => {
    // A phone's toolbar sliding away resizes the window; the scenes use svh and lvh, which don't change
    if (touchOnly && window.innerWidth === width) return
    width = window.innerWidth
    remeasure()
  }
  window.addEventListener('resize', onResize)
  // Late fonts and pictures move things around
  const observer = new ResizeObserver(remeasure)
  observer.observe(document.body)

  measure()

  return {
    lenis,
    locate(target: Element) {
      for (const scene of scenes) {
        const y = scene.locate?.(target) ?? null
        if (y !== null) return y
      }
      return null
    },
    /** Move the page without passing through what's in between. */
    jump(y: number) {
      jumping = true
      lenis.scrollTo(y, { immediate: true, force: true })
      // Already there: Lenis has nothing to report, but the scenes may still be easing
      render(window.scrollY, true)
      jumping = false
    },
    stop() {
      cancelAnimationFrame(frame)
      cancelAnimationFrame(queued)
      observer.disconnect()
      window.removeEventListener('resize', onResize)
      window.removeEventListener('touchstart', onTouch)
      window.removeEventListener('focusin', onFocus, true)
      lenis.destroy()
      for (const scene of scenes) scene.dispose()
    },
  }
}

export type Engine = ReturnType<typeof createEngine>
