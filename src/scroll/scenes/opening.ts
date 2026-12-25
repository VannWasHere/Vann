import { OPENING, total } from '../../lib/scenes'
import type { Engine, Scene } from '../engine'
import { clear, dive, easeInOut, find, findAll, progress, type Square } from '../tools'

/** The rest of the hero clears out in the first part of the dive */
const CLEARED = 0.24
/** How far the flaps fold; they've left the screen a little before this */
const FOLD = 82

/**
 * Home page: the hero holds while the headline's full stop swells into a red
 * lid. The lid is cut along its seam and folds open onto the project box.
 */
export function opening() {
  const track = find('[data-opening]')
  const hero = find('[data-hero]', track)
  const content = find('[data-zoom]', track)
  const dot = find('[data-dot]', track)
  const mark = find('[data-mark]', track)
  const fades = findAll('[data-fade]', track)
  const lid = find('[data-lid]', track)
  const flaps = findAll('[data-flap]', lid)
  const shades = findAll('[data-shade]', lid)
  const cut = find('[data-cut]', lid)

  /** Scroll positions where the lid starts to grow, fills the stage, is cut, and is open */
  let at = { start: 0, full: 1, cut: 1, open: 1 }
  let from: Square = { x: 0, y: 0, size: 1 }
  let to: Square = { x: 0, y: 0, size: 1 }
  /** The lid starts on something that isn't a flat red square: fade it in */
  let soft = false
  let here = 0

  const scene: Scene = {
    measure() {
      // Everything below is measured where it sits before the dive
      clear([content], 'transform')
      const height = hero.offsetHeight
      hero.style.setProperty('--hero-h', `${height}px`)

      const box = hero.getBoundingClientRect()
      const stage = parseFloat(getComputedStyle(lid).perspective) / 1.15
      const start = Math.max(0, height - stage)
      const length = (track.offsetHeight - height) / total(OPENING)
      const full = start + OPENING.zoom * length
      at = { start, full, cut: full + OPENING.cut * length, open: full + (OPENING.cut + OPENING.open) * length }

      // The square it grows from: the full stop, or the mark's red box where the
      // headline has already scrolled away (phones). Coordinates are the hero's.
      const square = (element: Element): Square => {
        const r = element.getBoundingClientRect()
        return { x: r.left - box.left + r.width / 2, y: r.top - box.top + r.height / 2, size: r.width }
      }
      to = { x: box.width / 2, y: height - stage / 2, size: lid.offsetWidth }
      from = square(dot)
      soft = from.y - from.size < height - stage
      if (soft) from = square(find('[data-stage] rect', mark))
      const inner = content.getBoundingClientRect()
      content.style.transformOrigin = `${from.x - (inner.left - box.left)}px ${from.y - (inner.top - box.top)}px`
    },

    render({ y }) {
      here = y
      const zoom = progress(y, at.start, at.full)
      const open = progress(y, at.cut, at.open)
      const covered = zoom === 1
      const faded = progress(zoom, 0, CLEARED)

      // Out of the picture, but not visibility: hidden: Tab and screen readers can go back to it
      hero.style.opacity = open === 1 ? '0' : ''
      hero.style.pointerEvents = faded === 1 ? 'none' : ''
      hero.style.background = covered ? 'none' : ''
      content.style.opacity = covered ? '0' : ''
      lid.style.visibility = zoom > 0 && open < 1 ? 'visible' : ''
      if (open === 1) return

      const move = dive(zoom, from, to)
      content.style.transform = zoom ? `translate(${move.x}px, ${move.y}px) scale(${move.zoom})` : ''
      for (const element of fades) element.style.opacity = faded ? `${1 - faded}` : ''

      lid.style.transform = `translate(${move.left}px, ${move.top}px) scale(${move.scale})`
      lid.style.opacity = soft ? `${progress(zoom, 0, 0.12)}` : ''
      // The solid square closes the hairline between the flaps until they part
      lid.style.background = open ? 'none' : ''
      cut.style.transform = `scaleX(${easeInOut(progress(y, at.full, at.cut))})`
      cut.style.visibility = open ? 'hidden' : ''

      const angle = open * FOLD
      flaps[0].style.transform = open ? `rotateX(${angle}deg)` : ''
      flaps[1].style.transform = open ? `rotateX(${-angle}deg)` : ''
      for (const shade of shades) shade.style.opacity = `${open * 0.55}`
    },

    dispose() {
      clear([hero], '--hero-h', 'opacity', 'pointer-events', 'background')
      clear([content], 'transform', 'transform-origin', 'opacity')
      clear([...fades, lid, cut, ...flaps, ...shades], 'transform', 'opacity', 'visibility', 'background')
    },
  }

  /** Tabbing back into the hero once it has cleared out brings it back. */
  function connect({ jump }: Engine) {
    const onFocus = ({ target }: FocusEvent) => {
      if (here <= at.start || !(target as HTMLElement).matches(':focus-visible')) return
      jump(at.start)
      ;(target as HTMLElement).scrollIntoView({ block: 'nearest' })
    }
    hero.addEventListener('focusin', onFocus)
    return () => hero.removeEventListener('focusin', onFocus)
  }

  return { scene, connect }
}
