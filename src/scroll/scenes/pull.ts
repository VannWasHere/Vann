import type { Scene } from '../engine'
import { clear, easeOut, findAll, pageTop, progress } from '../tools'

/** How far in the picture starts */
const CLOSE = 0.22

/** Pictures start close up and pull back to their full frame as they come up the screen. */
export function pull(): Scene {
  const pictures = findAll('[data-pull]').map((frame) => ({
    image: frame.querySelector('img')!,
    frame,
    from: 0,
    to: 1,
    done: -1,
  }))
  const held = findAll('.deck__card')

  return {
    measure() {
      const screen = window.innerHeight
      // Let go of cards that hold (deck.ts) for a moment, to see where their place on the page is
      for (const card of held) card.style.position = 'static'
      for (const picture of pictures) {
        const top = pageTop(picture.frame)
        picture.from = top - screen
        picture.to = top - screen * 0.28
        picture.done = -1
      }
      clear(held, 'position')
    },

    render({ y }) {
      for (const picture of pictures) {
        const done = progress(y, picture.from, picture.to)
        if (done === picture.done) continue
        picture.done = done
        picture.image.style.transform = done < 1 ? `scale(${1 + CLOSE * (1 - easeOut(done))})` : ''
      }
    },

    dispose() {
      clear(pictures.map(({ image }) => image), 'transform')
    },
  }
}
