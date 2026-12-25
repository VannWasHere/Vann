import type { Engine } from './engine'
import { easeInOut, pageTop } from './tools'

/** Farther than this many screens, a jump goes through black */
const FAR = 2.6
const DARK = 200
const LIGHT = 420

const elementFor = (hash: string) => (hash.length > 1 ? document.getElementById(decodeURIComponent(hash.slice(1))) : null)

/** Where a link to an element should stop: its scroll-margin-top works as it does natively. */
const targetOf = (element: Element, { locate }: Engine) => {
  const y = locate(element) ?? pageTop(element) - parseFloat(getComputedStyle(element).scrollMarginTop || '0')
  return Math.min(Math.max(0, y), document.documentElement.scrollHeight - window.innerHeight)
}

/**
 * Links within the page. Nearby sections scroll into place, far ones cut through
 * black, and links marked data-tour play the scenes on the way.
 */
export function handleLinks(engine: Engine) {
  const { lenis, jump } = engine
  const black = document.createElement('div')
  black.className = 'scene-cut'
  black.setAttribute('aria-hidden', 'true')
  document.body.append(black)
  let cutting: Animation | null = null

  const cutTo = async (y: number, done: () => void) => {
    cutting?.cancel()
    cutting = black.animate({ opacity: [0, 1] }, { duration: DARK, easing: 'ease-in', fill: 'forwards' })
    try {
      await cutting.finished
    } catch {
      return // another cut took over
    }
    jump(y)
    done()
    cutting = black.animate({ opacity: [1, 0] }, { duration: LIGHT, easing: 'ease-out', fill: 'forwards' })
  }

  const onClick = (event: MouseEvent) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    const link = (event.target as Element).closest<HTMLAnchorElement>('a[href*="#"]')
    if (!link || link.target || link.pathname !== location.pathname || link.search !== location.search) return
    const { hash } = link
    const target = elementFor(hash)
    if (!target) return
    event.preventDefault()

    const y = targetOf(target, engine)
    const screens = Math.abs(y - window.scrollY) / window.innerHeight
    // First, so the Back button returns to where the visitor was
    if (location.hash !== hash) history.pushState(null, '', hash)
    // Last, so the browser moves keyboard focus to the section and has nowhere left to scroll
    const arrive = () => {
      location.replace(hash)
      if (Math.abs(window.scrollY - y) > 2) jump(y)
    }

    if (link.dataset.tour !== undefined) {
      lenis.scrollTo(y, { duration: 2.8, easing: easeInOut, force: true, onComplete: arrive })
    } else if (screens > FAR) {
      void cutTo(y, arrive)
    } else {
      lenis.scrollTo(y, { duration: 0.7 + screens * 0.3, easing: easeInOut, force: true, onComplete: arrive })
    }
  }

  document.addEventListener('click', onClick)
  return () => {
    document.removeEventListener('click', onClick)
    black.remove()
  }
}

/**
 * Links to a project that a scene moves around (/projects/#beastforge): the
 * browser only knows where the card is right now, so correct where it landed.
 */
export function landOnHash(engine: Engine) {
  const land = () => {
    const target = elementFor(location.hash)
    const y = target && engine.locate(target)
    if (y !== null) engine.jump(y)
  }
  // A reload goes back to where the visitor was instead
  const [entry] = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[]
  if (entry?.type === 'navigate') land()
  window.addEventListener('hashchange', land)
  return () => window.removeEventListener('hashchange', land)
}
