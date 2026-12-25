import { reel } from '../../lib/reel'
import { OPENING, REEL } from '../../lib/scenes'
import type { Engine, Scene } from '../engine'
import { clamp, clear, easeInOut, easeOut, find, pageTop, progress } from '../tools'

const LAST = 5
/** A step asked for this recently is still on its way (ms) */
const UNDER_WAY = 1100

/**
 * Home page: the held stage where scrolling turns the project box. Publishes the
 * position (src/lib/reel.ts), brings the box up as the lid opens, and lets the
 * packing list slide over the stage at the end.
 */
export function boxReel() {
  const track = find('[data-reel]')
  const stage = find('[data-reel-stage]', track)
  const box = find('[data-box]', track)
  const text = find('[data-reel-text]', track)
  const line = find('[data-reel-line]', track)
  const dim = find('[data-reel-dim]', track)

  /** Scroll positions of the first stop, and the lengths of the lid, one turn and one screen */
  let first = 0
  let lid = 1
  let turn = 1
  let end = 0
  let screen = 1
  let here = 0

  const scene: Scene = {
    measure() {
      const top = pageTop(track)
      const nav = parseFloat(getComputedStyle(stage.parentElement!).top)
      screen = stage.parentElement!.offsetHeight
      // The track is the lid, the turns, a pause, and one screen for the list on top of the stage itself
      const length = (track.offsetHeight - 2 * screen) / (OPENING.open + REEL.turn * LAST + REEL.rest)
      lid = OPENING.open * length
      turn = REEL.turn * length
      first = top - nav + lid
      end = first + (REEL.turn * LAST + REEL.rest) * length
    },

    render({ y, jump }) {
      here = y
      const position = y < first ? progress(y, first - lid, first) - 1 : clamp((y - first) / turn, 0, LAST)
      reel.set(position, jump)
      line.style.transform = `scaleX(${clamp(position, 0, LAST) / LAST})`

      // The box comes up out of the dark while the lid opens
      const risen = easeOut(position + 1 > 1 ? 1 : position + 1)
      box.style.transform = risen < 1 ? `translateY(${(1 - risen) * 16}%) scale(${0.55 + 0.45 * risen})` : ''
      const shown = progress(position, -0.4, -0.02)
      text.style.opacity = shown < 1 ? `${shown}` : ''
      text.style.transform = shown < 1 ? `translateY(${(1 - easeOut(shown)) * 3}rem)` : ''

      const covered = progress(y, end, end + screen)
      stage.style.transform = covered ? `scale(${1 - covered * 0.08})` : ''
      // Under the list and out of the picture, but Tab and screen readers can go back to it
      stage.style.opacity = covered === 1 ? '0' : ''
      dim.style.opacity = covered ? `${covered * 0.75}` : ''
    },

    dispose() {
      reel.connect(null)
      clear([stage, box, text, line, dim], 'transform', 'opacity')
    },
  }

  /** Hands the box's buttons and arrow keys to the page's scroll. */
  function connect({ lenis, jump }: Engine) {
    const at = (stop: number) => first + stop * turn
    const steady = () => here >= first - 1 && here <= end + 1
    let goal = 0
    let asked = -Infinity

    const settle = (stop: number) => {
      if (!steady()) return false
      asked = -Infinity
      jump(at(stop))
      return true
    }

    reel.connect({
      settle,
      step(direction) {
        // Quick presses add up, instead of all starting from the stop the page is still passing
        const from = performance.now() - asked < UNDER_WAY ? goal : (reel.stop() ?? 0)
        const next = (from + direction + LAST + 1) % (LAST + 1)
        if (Math.abs(next - from) > 1 && settle(next)) return
        goal = next
        asked = performance.now()
        lenis.scrollTo(at(next), { duration: 0.9, easing: easeInOut })
      },
    })

    // Tabbing onto the stage while the lid still covers it, or the list already does
    const onFocus = (event: FocusEvent) => {
      if (!steady() && (event.target as HTMLElement).matches(':focus-visible')) jump(here < first ? first : at(LAST))
    }
    track.addEventListener('focusin', onFocus)
    return () => track.removeEventListener('focusin', onFocus)
  }

  return { scene, connect }
}
