import type { Engine, Scene } from '../engine'
import { clear, find, pageTop, progress } from '../tools'

/** Projects: cards stacked like sheets. A covered card falls back and goes dark. */
export function deck() {
  const list = find('[data-deck]')
  const cards = [...list.children] as HTMLElement[]
  const sheets = cards.map((card) => card.firstElementChild as HTMLElement)

  /** For each card: where it starts to hold, and where the next one starts to cover it */
  let holds: { at: number; covering: number }[] = []

  const scene: Scene = {
    measure() {
      const heights = cards.map((card) => card.offsetHeight)
      cards.forEach((card, i) => card.style.setProperty('--card', `${heights[i]}px`))
      const tops = cards.map((card) => parseFloat(getComputedStyle(card).top))
      const gap = parseFloat(getComputedStyle(list).rowGap)
      let place = pageTop(list)
      const places = heights.map((height) => {
        const at = place
        place += height + gap
        return at
      })
      holds = cards.map((_, i) => ({
        at: places[i] - tops[i],
        covering: i + 1 < cards.length ? places[i + 1] - tops[i] - heights[i] : Infinity,
      }))
    },

    render({ y }) {
      sheets.forEach((sheet, i) => {
        const next = holds[i + 1]
        const covered = next ? progress(y, holds[i].covering, next.at) : 0
        sheet.style.transform = covered ? `scale(${1 - covered * 0.06})` : ''
        // Out of sight, but still there for the keyboard
        sheet.style.opacity = covered === 1 ? '0' : covered ? `${1 - covered * 0.65}` : ''
      })
    },

    locate(target) {
      const i = cards.indexOf(target as HTMLElement)
      return i < 0 ? null : holds[i].at
    },

    dispose() {
      clear(cards, '--card')
      clear(sheets, 'transform', 'opacity')
    },
  }

  /** Tabbing back to a link on a covered card brings that card up again. */
  function connect({ lenis }: Engine) {
    const onFocus = (event: FocusEvent) => {
      const i = cards.findIndex((card) => card.contains(event.target as Node))
      const next = holds[i + 1]
      if (next && window.scrollY > holds[i].covering) lenis.scrollTo(holds[i].at, { duration: 0.6 })
    }
    list.addEventListener('focusin', onFocus)
    return () => list.removeEventListener('focusin', onFocus)
  }

  return { scene, connect }
}
