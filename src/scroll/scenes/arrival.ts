import { ARRIVAL, total } from '../../lib/scenes'
import type { Scene } from '../engine'
import { clear, dive, find, pageTop, progress, type Square } from '../tools'

/**
 * Contact, the opening in reverse: the section arrives as a red screen, which
 * pulls back until it's the dot of the question mark.
 */
export function arrival(): Scene {
  const track = find('[data-arrival]')
  const stage = find('[data-arrival-stage]', track)
  const title = find('[data-arrival-zoom]', track)
  const dot = find('[data-arrival-dot]', track)
  const red = find('[data-arrival-red]', track)

  let from: Square = { x: 0, y: 0, size: 1 }
  let to: Square = { x: 0, y: 0, size: 1 }
  let start = 0
  let end = 1

  return {
    measure() {
      clear([title], 'transform')
      const box = stage.getBoundingClientRect()
      const inner = title.getBoundingClientRect()
      const point = dot.getBoundingClientRect()
      from = { x: point.left - box.left + point.width / 2, y: point.top - box.top + point.height / 2, size: point.width }
      to = { x: box.width / 2, y: box.height / 2, size: red.offsetWidth }
      title.style.transformOrigin = `${from.x - (inner.left - box.left)}px ${from.y - (inner.top - box.top)}px`

      const nav = parseFloat(getComputedStyle(stage).top)
      const length = (track.offsetHeight - stage.offsetHeight) / total(ARRIVAL)
      start = pageTop(track) - nav
      end = start + ARRIVAL.zoom * length
    },

    render({ y }) {
      const out = progress(y, start, end)
      const move = dive(1 - out, from, to)
      title.style.visibility = out ? '' : 'hidden'
      title.style.transform = out < 1 ? `translate(${move.x}px, ${move.y}px) scale(${move.zoom})` : ''
      red.style.visibility = out < 1 ? '' : 'hidden'
      red.style.transform = `translate(${move.left}px, ${move.top}px) scale(${move.scale})`
    },

    dispose() {
      clear([title, red], 'transform', 'transform-origin', 'visibility')
    },
  }
}
