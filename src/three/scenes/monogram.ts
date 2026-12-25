import {
  DirectionalLight,
  Euler,
  ExtrudeGeometry,
  Group,
  MathUtils,
  Mesh,
  MeshPhysicalMaterial,
  Quaternion,
  Raycaster,
  Shape,
  Vector2,
  Vector3,
} from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import monogram from '../../data/monogram.json'
import { Stage, type Controller } from '../Stage'
import { createEnvironment } from '../environment'
import { nextFrame } from '../../lib/schedule'
import type { Capabilities } from '../capabilities'
import type { SceneContext, SceneHandle } from '../types'

export type MonogramOptions = {
  /** Element whose pointer movement tilts the monogram (the hero section). */
  interactionRoot: () => HTMLElement | null
}

const CANVAS = monogram.canvas
const DEPTH = 8
const FILLET = 1.2

/**
 * The 64-unit canvas spans this share of the stage. The poster SVG in
 * src/sections/Hero.tsx is oversized by the same amount so the two line up.
 */
const FIT = 1.12

const REST = new Euler(0.1, -0.36, 0)
const TILT_YAW = 0.42
const TILT_PITCH = 0.26
const SPIN_SPEED = 2.6 // radians per stage-width of drag
const CLICK_SLOP = 6 // px

// The full stop is a little parcel, sitting loose in its spot
const SIZE = monogram.box.size
const PARCEL_HOME = new Vector3(monogram.box.x + SIZE / 2 - CANVAS / 2, CANVAS / 2 - (monogram.box.y + SIZE / 2), 0)
/** Hops climb along the V's right arm (x per unit of height), so the parcel never cuts into the letter */
const ALONG_ARM = 0.36
const GRAVITY = 260 // canvas units per s²
const HOP_SPEED = 54
const BOUNCE = 0.34
const DROP_FROM = 40
/** A throw faster than this (rad/s) knocks the parcel over */
const KNOCK_SPEED = 7
const MAX_LAG = 0.45

/**
 * Rounds the outline's corners first, which keeps the extrude bevel from
 * spiking out of the V's acute tips.
 */
function outlineShape(points: number[][]) {
  // SVG space (y down) → three.js space (y up), centred on the canvas
  const pts = points.map(([x, y]) => new Vector2(x - CANVAS / 2, CANVAS / 2 - y))
  const shape = new Shape()
  pts.forEach((point, i) => {
    const prev = pts[(i - 1 + pts.length) % pts.length]
    const next = pts[(i + 1) % pts.length]
    const toPrev = prev.clone().sub(point)
    const toNext = next.clone().sub(point)
    const r = Math.min(FILLET, toPrev.length() * 0.45, toNext.length() * 0.45)
    const a = point.clone().add(toPrev.normalize().multiplyScalar(r))
    const b = point.clone().add(toNext.normalize().multiplyScalar(r))
    if (i === 0) shape.moveTo(a.x, a.y)
    else shape.lineTo(a.x, a.y)
    shape.quadraticCurveTo(point.x, point.y, b.x, b.y)
  })
  shape.closePath()
  return shape
}

function letterGeometry(points: number[][]) {
  const geometry = new ExtrudeGeometry(outlineShape(points), {
    depth: DEPTH,
    curveSegments: 6,
    bevelEnabled: true,
    bevelThickness: 1.2,
    bevelSize: 0.8,
    // Pulls the bevel inside the outline so the silhouette matches the flat mark
    bevelOffset: -0.8,
    bevelSegments: 5,
  })
  geometry.translate(0, 0, -DEPTH / 2)
  geometry.computeVertexNormals()
  return geometry
}

/** Exponential smoothing that behaves the same at any frame rate. */
const damp = (current: number, target: number, lambda: number, dt: number) =>
  MathUtils.lerp(current, target, 1 - Math.exp(-lambda * dt))

/** Shortest signed angle, so wrapping the spin never reads as a sudden turn. */
const wrap = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle))

export async function mount(host: HTMLElement, context: SceneContext, options: MonogramOptions): Promise<SceneHandle> {
  const stage = new Stage(host, context.caps, { fov: 30, cameraZ: 10, onContextLost: context.onContextLost })
  try {
    return await build(stage, host, context.caps, options)
  } catch (error) {
    // Never leave a half-built canvas (and its GL context) behind
    stage.dispose()
    throw error
  }
}

async function build(stage: Stage, host: HTMLElement, caps: Capabilities, options: MonogramOptions): Promise<SceneHandle> {
  const { scene } = stage
  await nextFrame()

  scene.environment = createEnvironment()
  scene.environmentIntensity = 0.9

  const key = new DirectionalLight('#ffffff', 1.9)
  key.position.set(-3, 4, 6)
  const rim = new DirectionalLight('#ff4a3d', 2.2)
  rim.position.set(5, 1.5, -4)
  scene.add(key, rim)

  // The letter and the parcel's tape band share one material (one shader program)
  const ceramic = new MeshPhysicalMaterial({
    color: monogram.v.color,
    roughness: 0.34,
    clearcoat: 1,
    clearcoatRoughness: 0.16,
  })
  // Painted board: less clearcoat than the ceramic, so the red stays saturated
  // (a shade deeper than the flat mark's red, which the lights lift back up)
  const paint = new MeshPhysicalMaterial({
    color: '#d42a2a',
    roughness: 0.5,
    clearcoat: 0.3,
    clearcoatRoughness: 0.35,
    envMapIntensity: 0.6,
  })

  await nextFrame()
  const letter = new Mesh(letterGeometry(monogram.v.points), ceramic)
  await nextFrame()

  // The tape band wraps the parcel front to back, standing just proud of the board
  const parcel = new Group()
  const proud = 0.12
  parcel.add(
    new Mesh(new RoundedBoxGeometry(SIZE, SIZE, SIZE, 4, 0.9), paint),
    new Mesh(new RoundedBoxGeometry(SIZE * 0.26, SIZE + proud * 2, SIZE + proud * 2, 3, 0.9 + proud), ceramic)
  )
  parcel.position.copy(PARCEL_HOME)

  const pivot = new Group()
  const model = new Group()
  model.add(letter, parcel)
  pivot.add(model)
  scene.add(pivot)
  await nextFrame()

  // ── Motion state ─────────────────────────────────────────────────────────
  const restQuat = new Quaternion().setFromEuler(REST)
  const pose = new Quaternion()
  const tmpQuat = new Quaternion()
  const tmpEuler = new Euler()

  const animateIntro = !caps.reducedMotion
  let intro = animateIntro ? 0 : 1 // 0 → 1 blend from flat/front to the rest pose
  let depth = animateIntro ? 0.02 : 1
  let depthVelocity = 0

  const tilt = { x: 0, y: 0, targetX: 0, targetY: 0 }
  const spin = { yaw: 0, pitch: 0, vYaw: 0, vPitch: 0 }

  // The parcel: hop height above its spot, a roll about x, and a lag that
  // trails the letter's turn. The intro drops it in, rolling into place.
  let hop = animateIntro ? DROP_FROM : 0
  let hopVelocity = 0
  let roll = animateIntro ? -Math.PI / 2 : 0
  let rollTarget = 0
  let rollVelocity = 0
  const lag = { x: 0, y: 0, vx: 0, vy: 0 }
  const turn = { yaw: 0, pitch: 0, vYaw: 0, vPitch: 0 }

  let dragging = false
  let moved = false
  let pointerId = -1
  let downAt = { x: 0, y: 0 }
  let lastPointer = { x: 0, y: 0, t: 0 }
  let floatClock = 0
  let floatAmp = 0
  let awakeUntil = 0
  let now = 0

  const wake = (seconds = 2.5) => {
    awakeUntil = Math.max(awakeUntil, now + seconds)
    stage.invalidate()
  }

  /** Sends the parcel up the arm and over in a full roll. */
  const knock = (direction: number) => {
    if (caps.reducedMotion) return
    hopVelocity = Math.max(hopVelocity, HOP_SPEED)
    rollTarget += direction * Math.PI * 2
    wake()
  }

  const controller: Controller = {
    resize() {
      const view = stage.viewSize()
      pivot.scale.setScalar((Math.min(view.width, view.height) * FIT) / CANVAS)
    },

    update(dt, elapsed) {
      now = elapsed
      const awake = dragging || now < awakeUntil

      // Intro: the letter inflates from the flat poster and turns to its rest pose
      if (intro < 1) intro = Math.min(1, intro + dt / 1.5)
      if (depth !== 1 || depthVelocity !== 0) {
        depthVelocity += (-(depth - 1) * 140 - depthVelocity * 13) * dt
        depth += depthVelocity * dt
        if (Math.abs(depth - 1) < 0.0005 && Math.abs(depthVelocity) < 0.001) {
          depth = 1
          depthVelocity = 0
        }
      }
      letter.scale.z = Math.max(0.02, depth)

      // Pointer tilt
      tilt.x = damp(tilt.x, tilt.targetX, 4.5, dt)
      tilt.y = damp(tilt.y, tilt.targetY, 4.5, dt)

      // Drag spin: inertia first, then a spring back to rest
      if (!dragging) {
        spin.yaw += spin.vYaw * dt
        spin.pitch += spin.vPitch * dt
        const friction = Math.exp(-2.6 * dt)
        spin.vYaw *= friction
        spin.vPitch *= friction
        if (Math.hypot(spin.vYaw, spin.vPitch) < 0.35) {
          spin.yaw = damp(spin.yaw, 0, 2.4, dt)
          spin.pitch = damp(spin.pitch, 0, 3, dt)
        }
      }

      // Parcel hops are ballistic, with dwindling bounces
      if (hop > 0 || hopVelocity !== 0) {
        hopVelocity -= GRAVITY * dt
        hop += hopVelocity * dt
        if (hop <= 0) {
          hop = 0
          hopVelocity = hopVelocity < -14 ? -hopVelocity * BOUNCE : 0
        }
      }

      // Roll on to the next whole turn (or back upright after the drop)
      if (roll !== rollTarget || rollVelocity !== 0) {
        rollVelocity += ((rollTarget - roll) * 85 - rollVelocity * 12) * dt
        roll += rollVelocity * dt
        if (Math.abs(rollTarget - roll) < 0.0005 && Math.abs(rollVelocity) < 0.005) {
          // Whole turns look the same: count from zero again
          roll = rollTarget = 0
          rollVelocity = 0
        }
      }

      // The parcel trails the letter's turn, then swings back past centre
      const yaw = spin.yaw + tilt.y
      const pitch = spin.pitch + tilt.x
      if (dt > 0) {
        const follow = 1 - Math.exp(-18 * dt)
        turn.vYaw += (wrap(yaw - turn.yaw) / dt - turn.vYaw) * follow
        turn.vPitch += ((pitch - turn.pitch) / dt - turn.vPitch) * follow
      }
      turn.yaw = yaw
      turn.pitch = pitch
      lag.vy += ((-turn.vYaw * 0.06 - lag.y) * 140 - lag.vy * 9) * dt
      lag.vx += ((-turn.vPitch * 0.06 - lag.x) * 140 - lag.vx * 9) * dt
      lag.y = MathUtils.clamp(lag.y + lag.vy * dt, -MAX_LAG, MAX_LAG)
      lag.x = MathUtils.clamp(lag.x + lag.vx * dt, -MAX_LAG, MAX_LAG)

      parcel.position.set(PARCEL_HOME.x + hop * ALONG_ARM, PARCEL_HOME.y + hop, PARCEL_HOME.z)
      parcel.rotation.set(lag.x + roll, lag.y, 0)

      // Gentle float while the visitor is around
      if (!caps.reducedMotion) {
        floatAmp = damp(floatAmp, awake ? 1 : 0, awake ? 1.6 : 2.2, dt)
        floatClock += dt
      }
      pivot.position.y = Math.sin(floatClock * 1.25) * 0.07 * floatAmp

      // Compose: rest pose (blended in by the intro) → pointer tilt → drag spin
      const eased = 1 - Math.pow(1 - intro, 3)
      pose.identity().slerp(restQuat, eased)
      tmpEuler.set(tilt.x, tilt.y, 0)
      tmpQuat.setFromEuler(tmpEuler)
      pose.premultiply(tmpQuat)
      tmpEuler.set(spin.pitch, spin.yaw, 0)
      tmpQuat.setFromEuler(tmpEuler)
      pose.premultiply(tmpQuat)
      model.quaternion.copy(pose)

      const settling =
        intro < 1 ||
        depth !== 1 ||
        hop !== 0 ||
        hopVelocity !== 0 ||
        roll !== rollTarget ||
        rollVelocity !== 0 ||
        Math.abs(lag.x) + Math.abs(lag.y) > 0.0005 ||
        Math.abs(lag.vx) + Math.abs(lag.vy) > 0.005 ||
        Math.abs(tilt.x - tilt.targetX) > 0.0005 ||
        Math.abs(tilt.y - tilt.targetY) > 0.0005 ||
        Math.abs(spin.yaw) > 0.0005 ||
        Math.abs(spin.pitch) > 0.0005 ||
        floatAmp > 0.002
      return dragging || settling
    },
  }

  // ── Input ────────────────────────────────────────────────────────────────
  const root = options.interactionRoot() ?? host
  const { canvas } = stage
  const raycaster = new Raycaster()
  const ndc = new Vector2()

  const overParcel = (event: PointerEvent) => {
    stage.toNdc(event, ndc)
    raycaster.setFromCamera(ndc, stage.camera)
    return raycaster.intersectObject(parcel, true).length > 0
  }

  const onHover = (event: PointerEvent) => {
    if (event.pointerType === 'touch') return
    const rect = host.getBoundingClientRect()
    const nx = MathUtils.clamp(((event.clientX - rect.left) / rect.width) * 2 - 1, -1.5, 1.5)
    const ny = MathUtils.clamp(((event.clientY - rect.top) / rect.height) * 2 - 1, -1.5, 1.5)
    tilt.targetY = (nx / 1.5) * TILT_YAW
    tilt.targetX = (ny / 1.5) * TILT_PITCH
    if (!dragging && event.target === canvas) canvas.style.cursor = overParcel(event) ? 'pointer' : 'grab'
    wake()
  }

  const onLeave = () => {
    tilt.targetX = 0
    tilt.targetY = 0
    wake(1)
  }

  const onDown = (event: PointerEvent) => {
    // One pointer at a time (a second finger would make the logo jump), primary button only
    if (dragging || event.button !== 0) return
    dragging = true
    moved = false
    pointerId = event.pointerId
    canvas.setPointerCapture(pointerId)
    downAt = { x: event.clientX, y: event.clientY }
    lastPointer = { x: event.clientX, y: event.clientY, t: event.timeStamp }
    wake()
  }

  const onMove = (event: PointerEvent) => {
    if (!dragging || event.pointerId !== pointerId) return
    if (!moved) {
      // A press only becomes a spin once it travels; taps stay taps
      if (Math.hypot(event.clientX - downAt.x, event.clientY - downAt.y) <= CLICK_SLOP) return
      moved = true
      spin.vYaw = 0
      spin.vPitch = 0
      canvas.style.cursor = 'grabbing'
      lastPointer = { x: event.clientX, y: event.clientY, t: event.timeStamp }
      return
    }
    const dx = event.clientX - lastPointer.x
    const dy = event.clientY - lastPointer.y
    const dt = Math.max(1, event.timeStamp - lastPointer.t) / 1000
    const scale = SPIN_SPEED / Math.max(1, stage.width)
    spin.yaw += dx * scale
    spin.pitch = MathUtils.clamp(spin.pitch + dy * scale, -0.9, 0.9)
    spin.vYaw = MathUtils.lerp(spin.vYaw, (dx * scale) / dt, 0.6)
    spin.vPitch = MathUtils.lerp(spin.vPitch, (dy * scale) / dt, 0.6)
    lastPointer = { x: event.clientX, y: event.clientY, t: event.timeStamp }
    wake()
  }

  // pointerup, pointercancel and lostpointercapture all end the press, so a
  // missed release can never leave the logo stuck mid-spin
  const onUp = (event: PointerEvent) => {
    if (!dragging || event.pointerId !== pointerId) return
    dragging = false
    pointerId = -1
    canvas.style.cursor = 'grab'
    if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId)

    if (!moved) {
      // A tap on the parcel knocks it over
      if (event.type === 'pointerup' && overParcel(event)) knock(1)
      wake()
      return
    }
    // A pause before letting go means no throw
    if (event.type !== 'pointerup' || event.timeStamp - lastPointer.t > 90) {
      spin.vYaw = 0
      spin.vPitch = 0
    }
    // A hard throw sends the parcel tumbling too
    if (Math.abs(spin.vYaw) > KNOCK_SPEED) knock(Math.sign(spin.vYaw))
    // Spin the shortest way home
    spin.yaw = wrap(spin.yaw)
    wake()
  }

  canvas.addEventListener('pointerdown', onDown)
  canvas.addEventListener('pointermove', onMove)
  canvas.addEventListener('pointerup', onUp)
  canvas.addEventListener('pointercancel', onUp)
  canvas.addEventListener('lostpointercapture', onUp)
  canvas.style.cursor = 'grab'
  // Horizontal drags spin; vertical swipes and pinch-zoom stay with the page
  canvas.style.touchAction = 'pan-y pinch-zoom'

  if (caps.debug) void import('../debug').then(({ attachDebug }) => attachDebug(stage, 'monogram'))

  await stage.start(controller)
  // Hero-wide hover tilt only once the scene can actually draw
  root.addEventListener('pointermove', onHover, { passive: true })
  root.addEventListener('pointerleave', onLeave)
  wake(animateIntro ? 3 : 0.5)

  return {
    dispose() {
      root.removeEventListener('pointermove', onHover)
      root.removeEventListener('pointerleave', onLeave)
      stage.dispose()
    },
  }
}
