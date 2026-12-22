import { useRef, useState, type CSSProperties, type PointerEvent } from 'react'
import FaceCard, { type Slide } from './FaceCard'
import {
  BASIS,
  EDGE_FRACTION,
  EDGE_FRACTION_PORTRAIT,
  FOV,
  KEY_LIGHT,
  TAB_LENGTH,
  TAB_TEETH,
  TAB_TOOTH_DEPTH,
  TAPE,
  TAPE_LEFT,
  TAPE_PRINT,
  TAPE_RIGHT,
  VISIT,
  faceBasis,
  faceRotation,
  tapePrintOffsets,
  transform,
  type Mat3,
} from '../lib/box'

type BoxPosterProps = {
  /** Six faces, in visiting order */
  slides: Slide[]
  /** The face pointing at the viewer */
  active: number
  /** The WebGL box is on screen: hold still and load nothing new */
  live: boolean
  /** A face was clicked */
  onFace: (index: number) => void
  /** A sideways drag: 1 turns to the next face, -1 to the previous one */
  onStep: (direction: 1 | -1) => void
}

/** How far a drag travels before it turns the box instead of clicking it */
const SWIPE = 36

// Four decimals keep the prerendered and hydrated styles identical
const round = (n: number) => Math.round(n * 1e4) / 1e4 || 0

/** A three.js rotation as a CSS matrix3d. CSS y points down, so the y row and column flip sign. */
function matrix3d(m: Mat3) {
  const [a, b, c, d, e, f, g, h, i] = m.map(round)
  return `matrix3d(${a},${-d || 0},${g},0,${-b || 0},${e},${-h || 0},0,${c},${-f || 0},${i},0,0,0,0,1)`
}

const FACE_TRANSFORMS = VISIT.map((m) => `${matrix3d(faceBasis(m))} translateZ(calc(var(--edge) / 2))`)

// Same camera as the WebGL scene: the CSS perspective distance that gives a
// FOV° vertical field of view across the stage's height
const STAGE_STYLE = {
  perspective: `${round(50 / Math.tan((FOV * Math.PI) / 360))}cqh`,
  '--edge-wide': `${EDGE_FRACTION * 100}cqmin`,
  '--edge-tall': `${EDGE_FRACTION_PORTRAIT * 100}cqmin`,
} as CSSProperties

const tabHeight = TAB_LENGTH + TAB_TOOTH_DEPTH
const toothTop = round((TAB_LENGTH / tabHeight) * 100)
const teeth = Array.from({ length: TAB_TEETH + 1 }, (_, n) => TAB_TEETH - n)
  .map((i) => `${round((i / TAB_TEETH) * 100)}% ${i % 2 ? 100 : toothTop}%`)
  .join(', ')

const TAPE_STYLE: Record<'tab' | 'full', CSSProperties> = {
  full: { left: `${TAPE_LEFT / 10}%`, width: `${(TAPE_RIGHT - TAPE_LEFT) / 10}%`, height: '100%' },
  tab: {
    left: `${TAPE_LEFT / 10}%`,
    width: `${(TAPE_RIGHT - TAPE_LEFT) / 10}%`,
    height: `${tabHeight / 10}%`,
    // Torn on the dispenser's teeth, like the texture
    clipPath: `polygon(0 0, 100% 0, 100% ${toothTop}%, ${teeth})`,
  },
}

// Where each copy of the print starts down the tape, in face units (1000 = 100cqh)
const PRINT: Record<'tab' | 'full', string[]> = {
  full: tapePrintOffsets(1000).map((offset) => `${offset / 10}cqh`),
  tab: tapePrintOffsets(TAB_LENGTH).map((offset) => `${offset / 10}cqh`),
}

const light = (() => {
  const length = Math.hypot(...KEY_LIGHT)
  return KEY_LIGHT.map((value) => value / length)
})()

// Measured off the WebGL render: a face turned away from the key light keeps
// 86% of the brightness of one facing it, and light adds the rest
const UNLIT_SHADE = 0.14
const KEY_GAIN = 0.17

/** Which faces turn towards the viewer, and how much shadow each one takes. */
function facesFacing(active: number) {
  const rotation = faceRotation(VISIT[active])
  return VISIT.map((m) => {
    const [x, y, z] = transform(rotation, BASIS[m][2])
    const lit = Math.max(0, x * light[0] + y * light[1] + z * light[2])
    return { visible: z > 0.01, shade: round(Math.max(0, UNLIT_SHADE - KEY_GAIN * lit)) }
  })
}

/**
 * The project box in CSS 3D: the prerendered stand-in until the WebGL scene
 * is ready, and the whole box wherever WebGL isn't available. Same angle and
 * proportions as the real thing, so the cross-fade lines up. Faces are drawn
 * the first time they turn into view, which keeps the page light.
 */
export default function BoxPoster({ slides, active, live, onFace, onStep }: BoxPosterProps) {
  const press = useRef<{ id: number; x: number; y: number } | null>(null)
  const faces = facesFacing(active)
  const [seen, setSeen] = useState<ReadonlySet<number>>(
    () => new Set(faces.flatMap((face, i) => (face.visible ? [i] : [])))
  )
  if (!live && faces.some((face, i) => face.visible && !seen.has(i))) {
    setSeen(new Set([...seen, ...faces.flatMap((face, i) => (face.visible ? [i] : []))]))
  }

  return (
    <div
      className="box-poster"
      style={STAGE_STYLE}
      aria-hidden="true"
      onPointerDown={(event) => {
        if (event.button === 0) press.current = { id: event.pointerId, x: event.clientX, y: event.clientY }
      }}
      onPointerUp={(event: PointerEvent<HTMLDivElement>) => {
        const start = press.current
        press.current = null
        if (!start || start.id !== event.pointerId) return
        const dx = event.clientX - start.x
        const dy = event.clientY - start.y
        // Dragging left brings the right-hand face round to the front, like the WebGL box
        if (Math.abs(dx) > SWIPE && Math.abs(dx) > Math.abs(dy)) return onStep(dx < 0 ? 1 : -1)
        if (Math.hypot(dx, dy) > SWIPE) return
        const face = (event.target as HTMLElement).closest<HTMLElement>('[data-face]')
        if (face) onFace(Number(face.dataset.face))
      }}
      // The browser took the gesture (a vertical scroll)
      onPointerCancel={() => (press.current = null)}
    >
      <div
        className="box-poster__cube"
        data-still={live || undefined}
        style={{ transform: matrix3d(faceRotation(VISIT[active])) }}
      >
        {slides.map((slide, i) => {
          const tape = TAPE[VISIT[i]]
          return (
            <div key={i} data-face={i} className="box-poster__face" style={{ transform: FACE_TRANSFORMS[i] }}>
              {seen.has(i) ? <FaceCard slide={slide} className="h-full w-full" /> : <div className="h-full w-full bg-kraft" />}
              {tape !== 'none' && (
                <span className="box-poster__tape" style={TAPE_STYLE[tape]}>
                  {PRINT[tape].map((top) => (
                    <span key={top} className="box-poster__print" style={{ top }}>
                      {TAPE_PRINT}
                    </span>
                  ))}
                </span>
              )}
              <span className="box-poster__shade" style={{ opacity: faces[i].shade }} />
            </div>
          )
        })}
      </div>
    </div>
  )
}
