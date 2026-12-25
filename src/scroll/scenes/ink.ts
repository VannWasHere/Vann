import type { Scene } from '../engine'
import { clear, clamp, findAll, pageTop, progress } from '../tools'

/** How visible a word is before it's inked, and how many words are drying at once */
const FAINT = 0.13
const WET = 5

/** Text that inks in word by word on its way up the screen. */
export function ink(): Scene {
  const blocks = findAll('[data-ink]').map((element) => ({
    words: findAll('[data-word]', element),
    element,
    from: 0,
    to: 1,
    done: -1,
  }))

  return {
    measure() {
      const screen = window.innerHeight
      for (const block of blocks) {
        const top = pageTop(block.element)
        block.from = top - screen * 0.86
        block.to = top + block.element.offsetHeight - screen * 0.56
        block.done = -1
      }
    },

    render({ y }) {
      for (const block of blocks) {
        const done = progress(y, block.from, block.to)
        if (done === block.done) continue
        block.done = done
        const front = done * (block.words.length + WET)
        block.words.forEach((word, i) => {
          const dry = clamp((front - i) / WET)
          word.style.opacity = dry === 1 ? '' : `${FAINT + (1 - FAINT) * dry}`
        })
      }
    },

    dispose() {
      for (const { words } of blocks) clear(words, 'opacity')
    },
  }
}
