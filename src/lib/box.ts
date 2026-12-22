/**
 * The project box's geometry, shared by the WebGL scene
 * (src/three/scenes/projectCube.ts) and its CSS 3D stand-in
 * (src/components/BoxPoster.tsx), so both hold a face at the same angle.
 *
 * Plain numbers only: this module ships in the page bundle, so it must never
 * import three.js. Axes are three.js axes: x right, y up, z towards the viewer.
 */

export type Vec3 = readonly [number, number, number]
/** Row-major 3 × 3 matrix */
export type Mat3 = readonly [number, number, number, number, number, number, number, number, number]

/**
 * BoxGeometry material groups: 0 +x, 1 -x, 2 +y, 3 -y, 4 +z, 5 -z.
 * Visiting order turns the box like a book (front → right → back → left),
 * then shows the bottom and finally the taped top, where the shipping label is.
 */
export const VISIT = [4, 0, 5, 1, 3, 2]

/** Each face's texture axes, from RoundedBoxGeometry's UV layout: [u → right, v → up, normal] */
export const BASIS: Record<number, readonly [Vec3, Vec3, Vec3]> = {
  0: [[0, 0, -1], [0, 1, 0], [1, 0, 0]],
  1: [[0, 0, 1], [0, 1, 0], [-1, 0, 0]],
  2: [[1, 0, 0], [0, 0, -1], [0, 1, 0]],
  3: [[1, 0, 0], [0, 0, 1], [0, -1, 0]],
  4: [[1, 0, 0], [0, 1, 0], [0, 0, 1]],
  5: [[-1, 0, 0], [0, 1, 0], [0, 0, -1]],
}

/** Where the packing tape crosses a face. */
export type Tape = 'none' | 'tab' | 'full'

/** The tape runs over the top and folds down onto the front and back. */
export const TAPE: Record<number, Tape> = { 0: 'none', 1: 'none', 2: 'full', 3: 'none', 4: 'tab', 5: 'tab' }

// Tape position on a face, in the 1000-unit square the textures are drawn on
export const TAPE_LEFT = 418
export const TAPE_RIGHT = 582
export const TAB_LENGTH = 168
/** Depth of the torn teeth at the end of a tab, and how many there are */
export const TAB_TEETH = 9
export const TAB_TOOTH_DEPTH = 9

/** Print running down the tape, repeated every TAPE_PRINT_STEP units from TAPE_PRINT_START. It's 323 units long. */
export const TAPE_PRINT = 'VANN SHIPPING CO'
export const TAPE_PRINT_START = 18
export const TAPE_PRINT_STEP = 360

/** Where each copy of the print starts on a tape that runs `length` units down the face. */
export const tapePrintOffsets = (length: number) =>
  Array.from({ length: Math.ceil((length - TAPE_PRINT_START) / TAPE_PRINT_STEP) }, (_, i) => TAPE_PRINT_START + i * TAPE_PRINT_STEP)

/** Three-quarter product-shot angle (Euler XYZ, radians): the taped top and one side always show. */
export const PRESENT: Vec3 = [0.34, -0.5, 0]

/** Vertical field of view (degrees) and the camera's distance from the box. */
export const FOV = 26
export const CAMERA_Z = 10

/** Box edge as a share of the stage's shorter side; portrait stages are width-bound, so the box takes more. */
export const EDGE_FRACTION = 0.46
export const EDGE_FRACTION_PORTRAIT = 0.54

/** Where the key light comes from: above, left and in front. */
export const KEY_LIGHT: Vec3 = [-4, 6, 7]

const multiply = (a: Mat3, b: Mat3): Mat3 => {
  const out = new Array<number>(9)
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 3; col++) {
      out[row * 3 + col] = a[row * 3] * b[col] + a[row * 3 + 1] * b[3 + col] + a[row * 3 + 2] * b[6 + col]
    }
  }
  return out as unknown as Mat3
}

/** Rotation matrix for an XYZ Euler angle, matching three.js (Rx · Ry · Rz). */
function eulerXYZ([x, y, z]: Vec3): Mat3 {
  const [cx, sx, cy, sy, cz, sz] = [Math.cos(x), Math.sin(x), Math.cos(y), Math.sin(y), Math.cos(z), Math.sin(z)]
  const rx: Mat3 = [1, 0, 0, 0, cx, -sx, 0, sx, cx]
  const ry: Mat3 = [cy, 0, sy, 0, 1, 0, -sy, 0, cy]
  const rz: Mat3 = [cz, -sz, 0, sz, cz, 0, 0, 0, 1]
  return multiply(multiply(rx, ry), rz)
}

const PRESENT_MATRIX = eulerXYZ(PRESENT)

/** The box's rotation when a face is upright and square to the camera, then presented. */
export function faceRotation(materialIndex: number): Mat3 {
  const [right, up, normal] = BASIS[materialIndex]
  return multiply(PRESENT_MATRIX, [...right, ...up, ...normal])
}

/** A face's placement on the box: its texture axes as columns. */
export function faceBasis(materialIndex: number): Mat3 {
  const [r, u, n] = BASIS[materialIndex]
  return [r[0], u[0], n[0], r[1], u[1], n[1], r[2], u[2], n[2]]
}

export function transform(m: Mat3, [x, y, z]: Vec3): Vec3 {
  return [m[0] * x + m[1] * y + m[2] * z, m[3] * x + m[4] * y + m[5] * z, m[6] * x + m[7] * y + m[8] * z]
}
