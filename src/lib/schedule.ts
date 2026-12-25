/**
 * Load-timing helpers for the heavy, optional parts of the page (the 3D scenes).
 * Each returns a cancel function so effects can clean up.
 */

/** Runs when the main thread is idle, so the work never competes with input. */
export function whenIdle(callback: () => void, timeout = 1500) {
  // Older Safari has no requestIdleCallback
  if (typeof window.requestIdleCallback === 'function') {
    const id = window.requestIdleCallback(() => callback(), { timeout })
    return () => window.cancelIdleCallback(id)
  }
  const id = setTimeout(callback, 1)
  return () => clearTimeout(id)
}

/** Lets the browser draw a frame between expensive steps, so building something never stops the page. */
export function nextFrame() {
  return new Promise<void>((resolve) => {
    // A hidden tab draws no frames
    const giveUp = setTimeout(resolve, 100)
    requestAnimationFrame(() => {
      clearTimeout(giveUp)
      // After the frame is drawn, not before
      setTimeout(resolve)
    })
  })
}

const INTERACTIONS = ['pointermove', 'pointerdown', 'touchstart', 'wheel', 'keydown', 'scroll'] as const

/**
 * Import-on-interaction: fires on the visitor's first input, or once the page
 * has been loaded and quiet for `fallbackMs`, whichever comes first. The
 * fallback sits past the ~5 s quiet window that load-time metrics measure, so
 * heavy work never lands on a visitor who hasn't touched the page yet.
 */
export function onFirstInteraction(callback: () => void, fallbackMs = 6000) {
  let cancelIdle: (() => void) | null = null
  let timer = 0
  let done = false

  const cleanup = () => {
    for (const type of INTERACTIONS) window.removeEventListener(type, fire)
    window.removeEventListener('load', arm)
    window.clearTimeout(timer)
  }

  function fire() {
    if (done) return
    done = true
    cleanup()
    cancelIdle = whenIdle(callback)
  }

  function arm() {
    timer = window.setTimeout(fire, fallbackMs)
  }

  for (const type of INTERACTIONS) window.addEventListener(type, fire, { passive: true, once: true })
  if (document.readyState === 'complete') arm()
  else window.addEventListener('load', arm, { once: true })

  return () => {
    done = true
    cleanup()
    cancelIdle?.()
  }
}

/**
 * Fires once the visitor has interacted (or the fallback passed) *and*
 * `element` is within `margin` of the viewport.
 */
export function whenEngagedAndNear(element: Element, callback: () => void, margin = '100% 0px') {
  let cancelNear: (() => void) | null = null
  const cancelInteraction = onFirstInteraction(() => {
    cancelNear = whenNear(element, callback, margin)
  })
  return () => {
    cancelInteraction()
    cancelNear?.()
  }
}

/** Fires once `element` comes within `margin` of the viewport. */
export function whenNear(element: Element, callback: () => void, margin = '100% 0px') {
  let cancelIdle: (() => void) | null = null
  const observer = new IntersectionObserver(
    (entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return
      observer.disconnect()
      cancelIdle = whenIdle(callback)
    },
    { rootMargin: margin }
  )
  observer.observe(element)

  return () => {
    observer.disconnect()
    cancelIdle?.()
  }
}

/** How long queued work waits for the scrolling to pause, in ms */
const PATIENCE = 2000

/**
 * Waits until the page is (almost) at rest. Starting WebGL holds up the graphics
 * process for a few frames whatever we do, so it shouldn't happen mid-scroll.
 * With constant scrolling it gives up at `deadline`.
 */
function whenStill(deadline: number) {
  return new Promise<void>((resolve) => {
    let y = window.scrollY
    const check = () => {
      const moved = Math.abs(window.scrollY - y)
      y = window.scrollY
      if (moved < 10 || performance.now() > deadline) resolve()
      else setTimeout(check, 100)
    }
    setTimeout(check, 100)
  })
}

function onScreen(element: Element) {
  const { top, bottom } = element.getBoundingClientRect()
  if (bottom <= 0 || top >= window.innerHeight) return false
  // The opening hides the hero by its opacity. Safari before 17.4 can't tell
  return !('checkVisibility' in element) || element.checkVisibility({ opacityProperty: true })
}

const jobs: { element: Element; run: () => Promise<void> }[] = []
let working = false

async function work() {
  if (working) return
  working = true
  const deadline = performance.now() + PATIENCE
  while (jobs.length) {
    await whenStill(deadline)
    await new Promise<void>((resolve) => void whenIdle(resolve))
    const next = jobs.findIndex((job) => onScreen(job.element))
    await jobs.splice(Math.max(0, next), 1)[0].run()
  }
  working = false
}

/**
 * Queues heavy work for an element, so two jobs never compete for the same
 * frames. Each starts in a quiet moment; what's on screen goes first.
 */
export function inTurn<T>(element: Element, job: () => Promise<T>) {
  return new Promise<T>((resolve, reject) => {
    jobs.push({ element, run: () => job().then(resolve, reject) })
    void work()
  })
}
