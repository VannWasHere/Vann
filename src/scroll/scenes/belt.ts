import type { Scene } from '../engine'
import { clear, easeOut, find, pageTop, progress } from '../tools'

/** Projects: the sealed boxes come in a row at a time, from alternate sides. */
export function belt(): Scene {
  const boxes = ([...find('[data-belt]').children] as HTMLElement[]).map((element) => ({
    element,
    /** Scroll positions where its row sets off and is parked */
    from: 0,
    to: 1,
    /** How far away it starts, in px; the sign is the side */
    away: 0,
    arrived: -1,
  }))

  return {
    measure() {
      const screen = window.innerHeight
      const width = window.innerWidth
      let row = -1
      let top = -1
      for (const box of boxes) {
        const at = pageTop(box.element)
        if (Math.abs(at - top) > 1) row++
        top = at
        box.from = at - screen * 1.05
        box.to = at - screen * 0.66
        box.away = (row % 2 ? 1 : -1) * width * 0.42
        box.arrived = -1
      }
    },

    render({ y }) {
      for (const box of boxes) {
        const arrived = progress(y, box.from, box.to)
        if (arrived === box.arrived) continue
        box.arrived = arrived
        box.element.style.transform = arrived < 1 ? `translateX(${box.away * (1 - easeOut(arrived))}px)` : ''
        box.element.toggleAttribute('data-moving', arrived < 1)
        box.element.toggleAttribute('data-parked', arrived > 0.92)
      }
    },

    dispose() {
      for (const { element } of boxes) {
        clear([element], 'transform')
        element.removeAttribute('data-moving')
        element.removeAttribute('data-parked')
      }
    },
  }
}
