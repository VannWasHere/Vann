import type { Engine, Scene } from '../engine'
import { clear, find, findAll, pageTop, progress } from '../tools'

/** How far a picture drifts inside its frame while it crosses the screen, as a share of its width */
const DRIFT = 0.04

/** Projects: the games section holds, and its cards run past sideways. */
export function strip() {
  const track = find('[data-strip]')
  const stage = find('[data-strip-stage]', track)
  const row = find('[data-strip-row]', track)
  const cards = [...row.children] as HTMLElement[]
  const pictures = findAll('picture > img', row)

  let start = 0
  let end = 1
  let travel = 0
  let width = 1
  let lefts: number[] = []
  let size = 1

  const scene: Scene = {
    measure() {
      clear([row], 'transform')
      const nav = parseFloat(getComputedStyle(stage).top)
      const { left } = stage.getBoundingClientRect()
      width = stage.clientWidth
      size = cards[0].offsetWidth
      lefts = cards.map((card) => card.getBoundingClientRect().left - left)
      // The last card stops where the first one started from the other side
      travel = Math.max(0, lefts[lefts.length - 1] + size + lefts[0] - width)
      start = pageTop(track) - nav
      end = start + track.offsetHeight - stage.offsetHeight - window.innerHeight * 0.12
    },

    render({ y }) {
      const moved = progress(y, start, end) * travel
      row.style.transform = moved ? `translateX(${-moved}px)` : ''
      pictures.forEach((picture, i) => {
        // -1 as it comes in on the right, 1 as it leaves on the left
        const across = Math.max(-1, Math.min(1, 1 - (2 * (lefts[i] - moved + size)) / (width + size)))
        picture.style.transform = `scale(${1 + 2 * DRIFT}) translateX(${across * DRIFT * 100}%)`
      })
    },

    locate(target) {
      const i = cards.indexOf(target as HTMLElement)
      if (i < 0) return null
      return start + Math.min(1, (lefts[i] - lefts[0]) / (travel || 1)) * (end - start)
    },

    dispose() {
      clear([row, ...pictures], 'transform')
    },
  }

  /** The keyboard reaches every card, so bring the one in focus on screen. */
  function connect({ lenis }: Engine) {
    const onFocus = (event: FocusEvent) => {
      const card = cards.find((element) => element.contains(event.target as Node))
      if (!card || !(event.target as HTMLElement).matches(':focus-visible')) return
      const y = scene.locate!(card)
      if (y !== null) lenis.scrollTo(y, { duration: 0.6 })
    }
    row.addEventListener('focusin', onFocus)
    return () => row.removeEventListener('focusin', onFocus)
  }

  return { scene, connect }
}
