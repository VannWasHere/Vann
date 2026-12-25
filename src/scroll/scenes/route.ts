import type { Scene } from '../engine'
import { clamp, clear, find, findAll, pageTop } from '../tools'

/** Where on the screen the parcel rides, from the top */
const RIDES_AT = 0.6

/** Experience: a parcel travels down the timeline and lights up each stop. */
export function route(): Scene {
  const list = find('[data-route]')
  const done = find('[data-route-done]', list)
  const parcel = find('[data-route-parcel]', list)
  const stops = findAll('[data-stop]', list)

  let top = 0
  let ride = 0
  /** How far down the line each stop is */
  let marks: number[] = []

  return {
    measure() {
      top = pageTop(stops[0])
      ride = window.innerHeight * RIDES_AT
      marks = stops.map((stop) => pageTop(stop) - top)
      list.style.setProperty('--route', `${marks[marks.length - 1]}px`)
    },

    render({ y }) {
      const length = marks[marks.length - 1]
      const at = clamp(y + ride - top, 0, length)
      parcel.style.transform = `translateY(${at}px)`
      done.style.transform = `scaleY(${at / length})`
      // The first one lights up when the parcel comes on screen with it
      stops.forEach((stop, i) => stop.toggleAttribute('data-lit', at > marks[i] - 12 && y + ride * 1.4 > top))
    },

    dispose() {
      list.style.removeProperty('--route')
      clear([parcel, done], 'transform')
      for (const stop of stops) stop.removeAttribute('data-lit')
    },
  }
}
