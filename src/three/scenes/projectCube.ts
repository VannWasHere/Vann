import {
  DirectionalLight,
  Euler,
  Group,
  MathUtils,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Quaternion,
  Raycaster,
  Vector2,
  Vector3,
} from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { Stage, type Controller } from '../Stage'
import { createEnvironment } from '../environment'
import {
  colorTexture,
  dataTexture,
  loadBitmap,
  loadCanvasFonts,
  uploadAndRelease,
} from '../textures/canvas'
import { drawArchiveFace, drawPaperGrain, drawProjectFace, drawRoughness, type CubeFace } from '../textures/faces'
import {
  BASIS,
  CAMERA_Z,
  EDGE_FRACTION,
  EDGE_FRACTION_PORTRAIT,
  FOV,
  KEY_LIGHT,
  PRESENT,
  TAPE,
  VISIT,
} from '../../lib/box'
import { reel } from '../../lib/reel'
import { nextFrame } from '../../lib/schedule'
import type { Capabilities } from '../capabilities'
import type { SceneContext, SceneHandle } from '../types'

export type { CubeFace, ProjectFace, ArchiveFace } from '../textures/faces'

export type CubeOptions = {
  /** Six faces, in visiting order. */
  faces: CubeFace[]
  /** Face shown first — whatever the poster was on when the scene mounted */
  initial: number
  /** The visitor turned the box to another face. */
  onActiveChange: (index: number) => void
  /** The front face was clicked. */
  onOpen: (index: number) => void
}

/** For pages that don't scroll the box (src/lib/reel.ts) */
export type CubeHandle = SceneHandle & {
  goTo: (index: number) => void
  step: (direction: 1 | -1) => void
}

// Shared with the CSS stand-in (src/components/BoxPoster.tsx) through src/lib/box.ts
const AXES = Object.fromEntries(
  Object.entries(BASIS).map(([index, axes]) => [index, axes.map((axis) => new Vector3(...axis))])
) as Record<number, [Vector3, Vector3, Vector3]>

const PRESENTED = new Quaternion().setFromEuler(new Euler(...PRESENT, 'XYZ'))
const PRESENTED_INVERSE = PRESENTED.clone().invert()

const EDGE = 2
const DRAG_SPEED = Math.PI * 1.15 // radians per stage-size of drag
const CLICK_SLOP = 6 // px
/** How far scrolling leans the box towards the next face before it turns over */
const LEAN = 0.16

/** Orientation that shows a face upright, square to the camera, then presented. */
function faceQuaternion(materialIndex: number) {
  const [right, up, normal] = AXES[materialIndex]
  const toFace = new Matrix4().makeBasis(right, up, normal).transpose()
  return new Quaternion().setFromRotationMatrix(toFace).premultiply(PRESENTED)
}

const FACE_POSES = VISIT.map(faceQuaternion)
const TOP_POSE = FACE_POSES[VISIT.indexOf(2)]

/**
 * The pose for a place on the reel. The box never rests half turned: it sits on
 * the nearest stop and leans towards the next one, and halfway there it goes over.
 */
function reelPose(position: number, target: Quaternion) {
  // The lid comes off: from the taped top round to the first project
  if (position < 0) return target.slerpQuaternions(TOP_POSE, FACE_POSES[0], MathUtils.smoothstep(position, -0.7, 0))
  const stop = Math.round(position)
  const beyond = position - stop
  const neighbour = FACE_POSES[MathUtils.clamp(stop + Math.sign(beyond), 0, FACE_POSES.length - 1)]
  return target.slerpQuaternions(FACE_POSES[stop], neighbour, 4 * beyond * beyond * LEAN)
}

const damp = (current: number, target: number, lambda: number, dt: number) =>
  MathUtils.lerp(current, target, 1 - Math.exp(-lambda * dt))

async function buildMaterials(stage: Stage, faces: CubeFace[], size: number, anisotropy: number) {
  const { renderer } = stage
  await loadCanvasFonts()

  // Screenshots decode in parallel, off the main thread
  const shots = faces.map((face) =>
    face.kind === 'project' && face.image ? loadBitmap(size > 700 ? face.image.large : face.image.small) : null
  )

  const grain = dataTexture(drawPaperGrain(256), 3)
  uploadAndRelease(renderer, grain)

  const materials: MeshStandardMaterial[] = []
  for (const [index, face] of faces.entries()) {
    const materialIndex = VISIT[index]
    const tape = TAPE[materialIndex]
    const shot = await shots[index]
    const canvas =
      face.kind === 'project' ? drawProjectFace(size, face, shot ?? null, tape) : drawArchiveFace(size, face, tape)
    shot?.close()

    const map = colorTexture(canvas, renderer, anisotropy)
    uploadAndRelease(renderer, map)

    const material = new MeshStandardMaterial({
      map,
      metalness: 0,
      roughness: 0.84,
      bumpMap: grain,
      bumpScale: 0.45,
    })
    if (tape !== 'none') {
      const roughness = dataTexture(drawRoughness(size / 2, tape))
      uploadAndRelease(renderer, roughness)
      material.roughnessMap = roughness
      material.roughness = 1
    }
    materials[materialIndex] = material
    await nextFrame()
  }
  return materials
}

export async function mount(host: HTMLElement, context: SceneContext, options: CubeOptions): Promise<CubeHandle> {
  if (options.faces.length !== VISIT.length) {
    throw new Error(`The box needs ${VISIT.length} faces, got ${options.faces.length}`)
  }
  const stage = new Stage(host, context.caps, { fov: FOV, cameraZ: CAMERA_Z, onContextLost: context.onContextLost })
  try {
    return await build(stage, context.caps, options)
  } catch (error) {
    // Never leave a half-built canvas (and its GL context) behind
    stage.dispose()
    throw error
  }
}

async function build(stage: Stage, caps: Capabilities, options: CubeOptions): Promise<CubeHandle> {
  const { faces } = options
  const { scene, camera } = stage
  await nextFrame()

  scene.environment = createEnvironment()
  scene.environmentIntensity = 0.78

  const key = new DirectionalLight('#ffffff', 2.1)
  key.position.set(...KEY_LIGHT)
  const fill = new DirectionalLight('#fff1e2', 0.55)
  fill.position.set(5, -2, 4)
  scene.add(key, fill)

  const materials = await buildMaterials(stage, faces, caps.textureSize, caps.anisotropy)
  const cube = new Mesh(new RoundedBoxGeometry(EDGE, EDGE, EDGE, 5, 0.075), materials)
  const pivot = new Group()
  pivot.add(cube)
  scene.add(pivot)

  // ── Motion state ─────────────────────────────────────────────────────────
  let active = MathUtils.clamp(options.initial, 0, faces.length - 1)
  const target = new Quaternion()
  /** Where the box should come to rest: wherever the page has scrolled to, or the picked face */
  const aim = () => {
    if (reel.position === null) return target.copy(FACE_POSES[active])
    active = reel.stop() ?? active
    return reelPose(reel.position, target)
  }
  cube.quaternion.copy(aim())

  let mode: 'idle' | 'drag' | 'inertia' | 'snap' = 'idle'
  let snapRate = 6
  const omega = new Vector3() // angular velocity, world space (axis × rad/s)
  const axis = new Vector3()
  const turn = new Quaternion()
  const local = new Quaternion()
  const normal = new Vector3()

  const parallax = { x: 0, y: 0, targetX: 0, targetY: 0 }
  let press = 1
  let pressVelocity = 0
  let floatClock = 0
  let floatAmp = 0
  let awakeUntil = 0
  let now = 0

  const wake = (seconds = 2.5) => {
    awakeUntil = Math.max(awakeUntil, now + seconds)
    stage.invalidate()
  }

  /** Turn to a face, and bring the page along where scrolling drives the box. */
  let settling = false
  function turnTo(index: number, rate: number) {
    active = index
    settling = true
    reel.settle(index)
    settling = false
    aim()
    omega.set(0, 0, 0)
    mode = 'snap'
    snapRate = rate
    options.onActiveChange(active)
    wake()
  }

  const goTo = (index: number) => turnTo((index + faces.length) % faces.length, 5.4)

  /** The page scrolled. While the visitor holds or throws the box, it's theirs. */
  function follow() {
    if (settling || mode === 'drag' || mode === 'inertia') return
    aim()
    if (reel.jumped) {
      cube.quaternion.copy(target)
      mode = 'idle'
    } else {
      mode = 'snap'
      snapRate = 7
    }
    wake(1.5)
  }

  /** After a free spin, settle on whichever face ended up nearest the viewer. */
  function settleOnNearest() {
    local.copy(PRESENTED_INVERSE).multiply(cube.quaternion)
    let best = active
    let bestDot = -Infinity
    VISIT.forEach((materialIndex, index) => {
      const facing = normal.copy(AXES[materialIndex][2]).applyQuaternion(local).z
      if (facing > bestDot) {
        bestDot = facing
        best = index
      }
    })
    turnTo(best, 6.5)
  }

  const controller: Controller = {
    resize() {
      const view = stage.viewSize()
      const fraction = view.width < view.height ? EDGE_FRACTION_PORTRAIT : EDGE_FRACTION
      pivot.scale.setScalar((Math.min(view.width, view.height) * fraction) / EDGE)
    },

    update(dt, elapsed) {
      now = elapsed

      if (mode === 'inertia') {
        const speed = omega.length()
        if (speed > 1e-4) {
          turn.setFromAxisAngle(axis.copy(omega).divideScalar(speed), speed * dt)
          cube.quaternion.premultiply(turn)
        }
        omega.multiplyScalar(Math.exp(-3.4 * dt))
        if (speed < 1.5) settleOnNearest()
      }

      if (mode === 'snap') {
        cube.quaternion.slerp(target, 1 - Math.exp(-snapRate * dt))
        if (cube.quaternion.angleTo(target) < 0.0015) {
          cube.quaternion.copy(target)
          mode = 'idle'
        }
      }

      // A small press when the front face is clicked
      if (press !== 1 || pressVelocity !== 0) {
        pressVelocity += (-(press - 1) * 320 - pressVelocity * 22) * dt
        press += pressVelocity * dt
        if (Math.abs(press - 1) < 0.0004 && Math.abs(pressVelocity) < 0.002) {
          press = 1
          pressVelocity = 0
        }
      }

      parallax.x = damp(parallax.x, parallax.targetX, 5, dt)
      parallax.y = damp(parallax.y, parallax.targetY, 5, dt)

      const awake = mode !== 'idle' || now < awakeUntil
      if (!caps.reducedMotion) {
        floatAmp = damp(floatAmp, awake ? 1 : 0, awake ? 1.8 : 2.4, dt)
        floatClock += dt
      }

      pivot.rotation.set(parallax.x, parallax.y, 0)
      pivot.position.y = Math.sin(floatClock * 1.15) * 0.06 * floatAmp
      cube.scale.setScalar(press)

      return (
        mode !== 'idle' ||
        press !== 1 ||
        Math.abs(parallax.x - parallax.targetX) > 0.0004 ||
        Math.abs(parallax.y - parallax.targetY) > 0.0004 ||
        floatAmp > 0.002
      )
    },
  }

  // ── Input ────────────────────────────────────────────────────────────────
  const raycaster = new Raycaster()
  const ndc = new Vector2()
  const { canvas } = stage
  let downAt = { x: 0, y: 0, t: 0 }
  let last = { x: 0, y: 0, t: 0 }
  // A press only becomes a drag once it travels past CLICK_SLOP, so taps and
  // scrolls that merely start on the box don't disturb it
  let pressed = false
  let moved = false
  let pointerId = -1

  function faceAt(event: PointerEvent) {
    stage.toNdc(event, ndc)
    raycaster.setFromCamera(ndc, camera)
    const hit = raycaster.intersectObject(cube, false)[0]
    return hit?.face ? VISIT.indexOf(hit.face.materialIndex) : -1
  }

  const onDown = (event: PointerEvent) => {
    if (event.button !== 0 || pressed) return
    pressed = true
    moved = false
    pointerId = event.pointerId
    canvas.setPointerCapture(pointerId)
    downAt = last = { x: event.clientX, y: event.clientY, t: event.timeStamp }
  }

  const onMove = (event: PointerEvent) => {
    if (!pressed || event.pointerId !== pointerId) {
      // Hover: lean towards the pointer, show a grab cursor over the box
      if (event.pointerType === 'mouse' && !pressed) {
        stage.toNdc(event, ndc)
        parallax.targetX = -ndc.y * 0.07
        parallax.targetY = ndc.x * 0.1
        canvas.style.cursor = faceAt(event) >= 0 ? 'grab' : 'default'
        wake()
      }
      return
    }

    if (!moved) {
      if (Math.hypot(event.clientX - downAt.x, event.clientY - downAt.y) <= CLICK_SLOP) return
      // A real drag: take over from whatever the box was doing
      moved = true
      mode = 'drag'
      omega.set(0, 0, 0)
      canvas.style.cursor = 'grabbing'
    }

    const dx = event.clientX - last.x
    const dy = event.clientY - last.y
    const distance = Math.hypot(dx, dy)
    if (distance > 0) {
      const angle = (distance / Math.min(stage.width, stage.height)) * DRAG_SPEED
      axis.set(dy, dx, 0).normalize()
      turn.setFromAxisAngle(axis, angle)
      cube.quaternion.premultiply(turn)

      const dt = Math.max(8, event.timeStamp - last.t) / 1000
      omega.lerp(axis.multiplyScalar(angle / dt), 0.55)
    }
    last = { x: event.clientX, y: event.clientY, t: event.timeStamp }
    wake()
  }

  const endPress = () => {
    pressed = false
    if (canvas.hasPointerCapture(pointerId)) canvas.releasePointerCapture(pointerId)
    pointerId = -1
    canvas.style.cursor = 'grab'
  }

  const onUp = (event: PointerEvent) => {
    if (!pressed || event.pointerId !== pointerId) return
    endPress()

    if (moved) {
      // Holding still before letting go means no throw
      if (event.timeStamp - last.t > 90) omega.set(0, 0, 0)
      mode = 'inertia'
      wake()
      return
    }

    // A tap or click
    const index = faceAt(event)
    if (index < 0) return
    // Opening needs the face squarely presented; mid-turn clicks just finish the turn
    if (index === active && cube.quaternion.angleTo(target) < 0.05) {
      press = 0.965
      options.onOpen(index)
    } else goTo(index)
    wake()
  }

  // The browser took the gesture (a scroll that started on the box) or capture
  // was lost: a bare press changes nothing, a drag in progress just settles
  const onCancel = (event: PointerEvent) => {
    if (!pressed || event.pointerId !== pointerId) return
    endPress()
    if (!moved) return
    mode = 'inertia'
    wake()
  }

  const onLeave = () => {
    parallax.targetX = 0
    parallax.targetY = 0
    wake(1)
  }

  canvas.addEventListener('pointerdown', onDown)
  canvas.addEventListener('pointermove', onMove)
  canvas.addEventListener('pointerup', onUp)
  canvas.addEventListener('pointercancel', onCancel)
  canvas.addEventListener('lostpointercapture', onCancel)
  canvas.addEventListener('pointerleave', onLeave)
  // Horizontal swipes spin the box; vertical swipes and pinch-zoom stay with the page
  canvas.style.touchAction = 'pan-y pinch-zoom'

  if (caps.debug) void import('../debug').then(({ attachDebug }) => attachDebug(stage, 'cube'))

  await stage.start(controller)
  cube.quaternion.copy(aim())
  const stopFollowing = reel.subscribe(follow)
  wake(1.5)

  return {
    goTo,
    step: (direction) => goTo(active + direction),
    dispose() {
      stopFollowing()
      stage.dispose()
    },
  }
}
