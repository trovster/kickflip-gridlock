import * as T from 'three'
import { Batch, pi, paint, shadow, span, type Point } from './geometry'
import { scuff, wipeout } from './wipeout'
import { type Run, clamp, mix, smooth, slope, lift } from './run'

const cotton = 0xfff8e9,
  denim = 0x404457,
  rubber = 0x22222a,
  skin = 0x875039,
  glove = 0x372925

// Join a stack of elliptical cross sections. Shared vertices let light roll
// continuously over the cloth, including folds where it gathers at a joint.
type Ring = [height: number, width: number, depth: number, shade?: number]
function loft(
  b: Batch,
  color: number,
  profile: Ring[],
  segments: number,
  shape?: (a: number, h: number, point: T.Vector3) => number,
) {
  const dye = new T.Color(color), p = new T.Vector3()
  for (const [i, [h, w, d, shade = 1]] of profile.entries()) {
    const start = b.p.length / 3
    for (let j = 0; j < segments; ++j) {
      const a = (2 * pi * j) / segments
      p.set(Math.sin(a) * w, h, Math.cos(a) * d)
      const light = shade * (shape ? shape(a, h, p) : 1)
      b.p.push(p.x, p.y, p.z)
      b.n.push(0, 0, 0)
      b.c.push(dye.r * light, dye.g * light, dye.b * light)
      if (i) {
        const v = start + j, next = start + ((j + 1) % segments)
        b.i.push(v - segments, next - segments, v, v, next - segments, next)
      }
    }
  }
}
function model(b: Batch, material?: T.Material) {
  const mesh: T.Mesh = b.mesh()
  mesh.geometry.computeVertexNormals()
  if (material) mesh.material = material
  return mesh
}

function board() {
  const b = new Batch()
  const xs = [-0.48, -0.465, -0.43, -0.37, -0.297, 0.297, 0.37, 0.43, 0.465, 0.48]
  const widths = [0.032, 0.069, 0.1, 0.112, 0.113, 0.113, 0.112, 0.1, 0.069, 0.032]
  const point = (i: number, sign: number, h: number): Point => [
    widths[i] * sign,
    h + Math.max(0, Math.abs(xs[i]) - 0.3) * 0.34,
    xs[i],
  ]
  for (let i = 0; i < xs.length - 1; i++) {
    b.quad(0x2e2f32, point(i, -1, 0), point(i + 1, -1, 0), point(i + 1, 1, 0), point(i, 1, 0))
    b.quad(0x8a3427, point(i, -1, -0.018), point(i, 1, -0.018), point(i + 1, 1, -0.018), point(i + 1, -1, -0.018))
    for (const s of [-1, 1])
      b.quad(0xc99769, point(i, s, 0), point(i, s, -0.018), point(i + 1, s, -0.018), point(i + 1, s, 0))
  }
  for (const s of [-1, 1]) {
    const z = 0.287 * s
    b.box(0xc99769, 0, 0.052, s * 0.479, 0.065, 0.018, 0.003)
    b.box(0x93979c, 0, -0.025, z, 0.07, 0.014, 0.077)
    b.rod(0x838487, [0, -0.029, z + 0.027 * s], [0, -0.084, z], 0.024, 0.019)
    b.rod(0xb9b6b1, [-0.096, -0.082, z], [0.096, -0.082, z], 0.014)
    for (const side of [-1, 1]) {
      b.rod(0xd2bf98, [side * 0.073, -0.082, z], [side * 0.108, -0.082, z], 0.037, 0.037, 18)
      b.rod(0x3e3a36, [side * 0.108, -0.082, z], [side * 0.109, -0.082, z], 0.021, 0.021, 14)
      b.rod(0xbfc0b8, [side * 0.109, -0.082, z], [side * 0.113, -0.082, z], 0.009)
      for (const off of [-0.022, 0.022]) b.box(0xb1b3ae, 0.027 * side, 0.001, z + off, 0.007, 0.002, 0.007)
    }
  }
  b.box(0xd3b48a, 0, -0.019, 0, 0.156, 0.003, 0.156, 0, pi / 4)
  b.box(rubber, 0, -0.021, 0, 0.126, 0.003, 0.126, 0, pi / 4)
  return b.mesh()
}

function helmet() {
  const b = new Batch()
  b.ball(skin, 0, -0.025, -0.014, 0.095, 0.118, 0.108)
  b.ball(0x221917, 0, -0.033, 0.021, 0.104, 0.092, 0.099)
  b.ball(skin, 0, -0.057, -0.117, 0.018, 0.025, 0.024)
  b.box(0x1e1816, 0, -0.029, -0.111, 0.165, 0.032, 0.017)
  for (const s of [-1, 1]) {
    b.ball(skin, s * 0.094, -0.071, -0.003, 0.016, 0.029, 0.02)
    b.rod(rubber, [s * 0.113, -0.011, -0.042], [s * 0.065, -0.129, -0.074], 0.009)
    b.rod(rubber, [s * 0.099, -0.052, 0.035], [s * 0.073, -0.111, -0.056], 0.007)
  }
  const shell = b.p.length / 3
  const rings: Ring[] = []
  for (let i = 0; i <= 22; ++i) {
    const a = mix(-0.72, pi / 2, i / 22)
    rings.push([0.011 + 0.14 * Math.sin(a), Math.cos(a) * 0.124, Math.cos(a) * 0.141])
  }
  loft(b, 0xffffff, rings, 40, (a, h, p) => {
    // Leave the face clear, with a low rim over the nape.
    p.y += 0.1 * smooth(-Math.cos(a) + 0.15) * clamp((0.151 - h) / 0.232) ** 2
    return 1 + 0.35 * Math.cos(a + 0.9)
  })
  // Planar projection runs the same three narrow stripes all the way over
  // the crown without pinching them at the pole.
  const uv = []
  for (let i = 0; i < b.p.length / 3; i++) uv.push(i < shell ? 0.02 : 0.5 + b.p[i * 3] * 3, 0.5)
  const map = paint(256, 8, (g) => {
    g.fillStyle = '#fff'
    g.fillRect(0, 0, 256, 8)
    g.fillStyle = '#b12d2a'
    g.fillRect(16, 0, 224, 8)
    g.fillStyle = '#161c20'
    g.fillRect(96, 0, 64, 8)
    g.fillStyle = '#fcf1d8'
    for (const i of [-1, 0, 1]) g.fillRect(124 + i * 21, 0, 8, 8)
  })
  const finish = new T.MeshPhongMaterial({ vertexColors: true, map, specular: 0x89898a, shininess: 48 })
  const mesh = model(b, finish)
  mesh.geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  return mesh
}

function torso(pose: 'ride' | 'tuck' | 'trick') {
  const b = new Batch()
  b.ball(denim, 0, -0.035, 0, 0.189, 0.129, 0.136)
  b.rod(0x603726, [0, 0.546, 0], [0, 0.711, -0.042], 0.075, 0.067, 18)
  const rings: Ring[] = [
    [-0.103, 0.154, 0.117, 0.018], [-0.109, 0.249, 0.18, 0.05], [-0.111, 0.258, 0.188, 0.37],
    [-0.109, 0.26, 0.189, 0.78], [-0.094, 0.259, 0.188, 0.91],
  ]
  for (let i = 0; i <= 36; i++) {
    const h = -0.09 + i * 0.016
    const waist = Math.sin((h + 0.09) * 5.7)
    rings.push([h, 0.248 - 0.032 * waist + 0.01 * smooth((0.07 - h) * 6), 0.187 - 0.018 * waist - 0.025 * h])
  }
  rings.push([0.512, 0.253, 0.155], [0.543, 0.238, 0.14], [0.577, 0.161, 0.11],
    [0.585, 0.106, 0.092, 0.79], [0.589, 0.102, 0.089], [0.598, 0.095, 0.084], [0.592, 0.069, 0.069, 0.44])
  const crease = (d: number) => Math.exp(-d * d)
  loft(b, cotton, rings, 56, (a, h, p) => {
    const side = Math.sin(a)
    // Vertical folds below the waist, pulled diagonally across the back
    // by the raised shoulder, with a second pinch below the sleeve.
    const drape = (Math.sin(7 * a - h * 5) + 0.42 * Math.cos(11 * a + h * 2)) * smooth((0.44 - h) * 1.92)
    const waist = crease((h - 0.12 - p.x * 0.82) * 33) * crease((p.x + 0.045) * 7)
    const shoulder = crease((h - 0.355 - p.x * 0.54) * 41) * crease((p.x - 0.127) * 10)
    const fold = drape * 0.012 - 0.015 * waist - 0.009 * shoulder
    const hip = smooth((0.17 - h) * 3.6) * smooth(side)
    p.x += side * fold + 0.051 * hip
    p.z += Math.cos(a) * fold
    p.y += 0.006 * drape + 0.071 * hip
    if (pose === 'tuck') {
      const gather = clamp((0.42 - h) / 0.53)
      p.x = (p.x - 0.051 * hip) * (1 - 0.066 * gather)
      p.y += (0.30 * smooth(0.32 - Math.cos(a)) + 0.03 * side ** 2) * gather - 0.071 * hip
      p.z += Math.sin(43 * h + side * 3) * 0.012 * gather
    } else if (pose === 'trick') {
      const thigh = smooth(side + 0.22) * clamp((0.35 - h) / 0.46)
      p.y += 0.157 * thigh
      p.z += 0.035 * thigh
      p.x += 0.027 * thigh
    }
    const shade = 1.91 + fold * 18 - 0.41 * side ** 2 - 0.53 * smooth((h - 0.44) * 7)
    return shade - 0.47 * crease((side - 0.93) * 5) * crease((h - 0.34) * 8)
  })
  return model(b)
}

// Prepare the gathered hems once. Knees can rise into the shirt during
// a flip or a tuck, so the fabric must lift with them.
function shirt() {
  const mesh = torso('ride')
  const targets = [torso('tuck'), torso('trick')]
  for (const attr of ['position', 'normal'] as const) {
    mesh.geometry.morphAttributes[attr] = targets.map((m) => m.geometry.attributes[attr])
  }
  mesh.updateMorphTargets()
  return mesh
}

function jeans(upper: boolean) {
  const b = new Batch()
  const thigh: Ring[] = [
    [-0.17, 0.05, 0.059, 0.32], [-0.094, 0.113, 0.111, 0.5], [0.18, 0.118, 0.117, 0.7],
    [0.44, 0.114, 0.112], [0.66, 0.104, 0.103], [0.715, 0.11, 0.109],
    [0.776, 0.104, 0.103], [0.85, 0.113, 0.11], [0.97, 0.103, 0.1],
    [1.08, 0.09, 0.087], [1.18, 0.062, 0.063], [1.225, 0, 0],
  ]
  const calf: Ring[] = [
    [-0.18, 0.062, 0.063], [-0.09, 0.095, 0.09], [0.04, 0.102, 0.099], [0.21, 0.098, 0.095],
    [0.35, 0.093, 0.09], [0.57, 0.087, 0.085], [0.67, 0.096, 0.091], [0.7, 0.088, 0.085, 0.62],
    [0.77, 0.098, 0.097], [0.81, 0.092, 0.087, 0.72], [0.89, 0.098, 0.092],
    [0.98, 0.094, 0.085, 0.83], [1, 0.082, 0.074, 0.4], [1, 0.03, 0.03, 0.28],
  ]
  loft(b, denim, upper ? thigh : calf, 24, (a, h, p) => {
    const fold = 0.05 * Math.cos(6 * a - h * 5) + 0.036 * Math.sin(4 * a + h * 6)
    p.x *= 1 + fold
    p.z *= 1 + fold
    p.y += 0.045 * Math.sin(2 * a + h * 9) + 0.031 * Math.cos(a - h * 5)
    return 1.42 + 4 * fold
  })
  return model(b)
}

function sleeve() {
  const b = new Batch()
  loft(b, cotton, [
    [-0.3, 0, 0], [-0.26, 0.067, 0.062], [-0.16, 0.093, 0.089], [-0.03, 0.107, 0.104],
    [0.13, 0.109, 0.106], [0.31, 0.104, 0.103], [0.465, 0.111, 0.105],
    [0.56, 0.104, 0.1], [0.633, 0.11, 0.105], [0.643, 0.112, 0.107, 0.84],
    [0.692, 0.113, 0.104, 0.94], [0.697, 0.107, 0.098, 0.5], [0.603, 0.051, 0.051, 0.11],
  ], 28, (a, h, p) => {
    const gather = 0.048 * Math.cos(5 * a + h * 3) * smooth(h + 0.22)
    p.x *= 1 + gather
    p.z *= 1 + gather
    p.y += 0.044 * Math.sin(a * 2 + h * 5)
    return 1.55 + 4.6 * gather
  })
  b.rod(skin, [0, 0.54, 0], [0, 1, 0], 0.052, 0.046, 14)
  b.ball(skin, 0, 1, 0, 0.047, 0.15, 0.046)
  return model(b)
}

function forearm(side: number) {
  const b = new Batch()
  loft(b, skin, [
    [-0.03, 0.041, 0.041], [0.12, 0.053, 0.048], [0.3, 0.051, 0.047],
    [0.64, 0.038, 0.036], [0.88, 0.032, 0.031], [1, 0.031, 0.029],
  ], 16)
  b.rod(glove, [0, 0.876, 0], [0, 1, 0], 0.041, 0.04, 14)
  b.ball(glove, 0, 1.08, 0, 0.048, 0.161, 0.028)
  b.rod(glove, [-0.031 * side, 1.035, 0], [-0.064 * side, 1.22, 0.014], 0.018, 0.012)
  for (let i = 0; i < 4; i++) {
    const x = side * (i - 1.5) * 0.021
    const knuckle: Point = [x * 1.12, 1.315 - 0.033 * Math.abs(i - 1), 0.012]
    b.rod(glove, [x, 1.142, 0], knuckle, 0.012, 0.01)
    b.rod(glove, knuckle, [knuckle[0], knuckle[1] + 0.078, 0.032], 0.01, 0.009)
  }
  return model(b)
}

function shoe() {
  const b = new Batch()
  const form = (a: number, h: number, p: T.Vector3) => {
    const toe = Math.sin(a)
    p.x += 0.038 - smooth((h - 0.063) * 13) * 0.073
    p.z *= 1.09 + 0.09 * toe
    p.y += 0.02 * Math.max(0, toe) ** 5
    return 1
  }
  loft(b, 0xb8b6aa, [
    [0.002, 0, 0, 0.31], [0.002, 0.134, 0.05, 0.4], [0.008, 0.145, 0.056, 0.87],
    [0.024, 0.146, 0.057], [0.03, 0.145, 0.056, 0.48], [0.033, 0.138, 0.053, 0.67],
  ], 28, form)
  loft(b, rubber, [
    [0.029, 0.142, 0.055], [0.054, 0.141, 0.053], [0.069, 0.128, 0.051],
    [0.091, 0.108, 0.051], [0.119, 0.085, 0.049], [0.132, 0.077, 0.048], [0.136, 0.04, 0.038],
  ], 28, form)
  for (let i = 0; i < 4; i++) b.box(0x736f68, 0.035 + i * 0.021, 0.121 - i * 0.013, 0, 0.008, 0.005, 0.063)
  return model(b)
}

export class Skater {
  root = new T.Group()
  body = new T.Group()
  contact = shadow(0.98, 1.83)
  skid = shadow(1.2, 1.91)
  dust = scuff()
  deck = board()
  shirt = shirt()
  head = helmet()
  limbs = [-1, 1].map((sign) => ({
    sign,
    thigh: jeans(true),
    shin: jeans(false),
    foot: shoe(),
    arm: sleeve(),
    fore: forearm(sign),
  }))
  constructor() {
    this.root.add(this.body, this.contact, this.skid, this.dust.group)
    this.body.add(this.deck, this.shirt, this.head)
    for (const l of this.limbs) this.body.add(l.thigh, l.shin, l.foot, l.arm, l.fore)
  }

  pose(r: Run, time: number) {
    const title = r.mode === 'title',
      t = title ? time : r.clock
    const turn = title ? -0.47 + 0.045 * Math.sin(t) : r.vx / 7.1
    const air = Math.sin(pi * r.progress),
      action = Math.sin(pi * r.flip)
    const duck = r.duck,
      land = Math.sin((pi * r.landed) / 0.32)
    const push = r.push * (1 - duck) * (1 - air)
    const twist = Math.sin(r.spinYaw * 0.5)
    const lean = (-0.21 - 0.28 * turn + 0.026 * Math.sin(t * 3)) * (1 - duck)
    const angle = slope(r.s)
    const pitch = r.onRamp && !r.inAir ? Math.atan(Math.tan(angle) + lift(r.s + 0.5) - lift(r.s - 0.5)) : angle
    this.root.rotation.x = pitch
    this.body.position.set(0, r.y * Math.cos(pitch), -r.y * Math.sin(pitch))
    this.body.rotation.y = r.spinYaw - turn * 0.33 - 0.065 * (1 - duck)
    this.skid.visible = false
    this.contact.rotation.z = 0
    this.contact.scale.setScalar(1 + air * 0.18)
    this.contact.visible = r.y < 0.55 || r.onRamp
    this.contact.position.set(0, 0.03 + (r.onRamp ? r.y : 0), 0)

    const pop = 0.37 * Math.sin(2 * pi * r.progress) * (r.big ? 0.55 : 1)
    const spin = smooth(r.flip) * pi * 2
    this.deck.position.set(0, 0.12 + air * 0.05 + action * 0.055, 0)
    this.deck.rotation.set(
      pop,
      r.move === 2 ? spin : 0,
      r.move === 2 ? -0.09 * turn : spin * (r.move === 1 ? -1 : 1) - 0.09 * turn,
      'YXZ',
    )
    const bounce = Math.sin(t * 3.6) * 0.015
    const hips = new T.Vector3(
      (-0.118 + turn * 0.081) * (1 - duck),
      mix(0.84 + bounce - 0.126 * land + 0.046 * air + 0.038 * action, 0.291, duck) - 0.096 * push,
      0.033 + duck * 0.174,
    )
    this.shirt.position.copy(hips)
    this.shirt.morphTargetInfluences![0] = duck
    this.shirt.morphTargetInfluences![1] = Math.max(air * 0.23, action) * (1 - duck)
    const yaw = (-0.59 + 0.12 * turn - 0.12 * air + 0.11 * Math.sin(t * 2.9) * Math.abs(turn)) * (1 - duck)
    const bend = mix(-0.59 - 0.14 * Math.abs(turn) + 0.34 * air - 0.12 * land + 0.025 * Math.cos(3 * t), -0.23, duck)
    this.shirt.rotation.set(bend - 0.24 * push, yaw + 0.37 * twist, lean, 'ZXY')
    const onShirt = (x: number, y: number, z: number) =>
      new T.Vector3(x, y, z).applyQuaternion(this.shirt.quaternion).add(hips)
    this.head.position.copy(onShirt(0, 0.747, -0.058))
    this.head.rotation.set(-0.03 - 0.05 * duck, -0.05 * (1 - duck) - 0.24 * turn + 0.58 * twist, lean * 0.72)

    for (const { sign: s, thigh, shin, foot, arm, fore } of this.limbs) {
      // The shoes stay planted fore and aft until the flick. Solve each
      // two-link leg from the moving hip and ankle, knees pointing outwards.
      const hip = hips.clone().add(new T.Vector3(s * mix(0.049, 0.095, duck), 0, s * 0.084 * (1 - duck)))
      const z = mix(s * (0.264 + 0.062 * action), -0.221, duck)
      foot.position.set(
        mix(-0.027 + (s < 0 ? 0.24 : -0.108) * action, 0.063 * s, duck),
        0.121 + air * 0.113 + action * (s < 0 ? 0.3 : 0.216) - Math.sin(pop) * z,
        z,
      )
      foot.rotation.set(
        pop + 0.24 * duck,
        mix(0.17 - s * 0.2 + s * 0.5 * action, pi / 2, duck),
        -turn * 0.085 + action * s * 0.28,
      )
      const ankle = foot.position.clone().add(new T.Vector3(-0.021, 0.092, 0))
      const dir = ankle.clone().sub(hip),
        len = dir.length()
      dir.normalize()
      const pole = new T.Vector3(0.84, 0.22, s * 0.58 - 0.2).lerp(new T.Vector3(s * 0.055, 1, 0), duck)
      pole.addScaledVector(dir, -pole.dot(dir)).normalize()
      const knee = hip
        .clone()
        .lerp(ankle, 0.51)
        .addScaledVector(pole, Math.sqrt(Math.max(0.01, 0.408 ** 2 - (len * 0.5) ** 2)))
      span(thigh, hip, knee)
      span(shin, knee, ankle)

      const shoulder = onShirt(s * 0.197, 0.471, 0)
      const spread = clamp((title ? 0.25 : 0.055) + Math.abs(turn) * 0.84 + action * 0.66 + 0.05 * Math.sin(4 * t + s) + 0.54 * Math.abs(twist))
      const upper = new T.Vector3(s * 0.53, -0.72, s * 0.53)
      const lower = new T.Vector3(-0.56 * s, -0.67, -0.44)
      upper.lerp(new T.Vector3(0.46 * s, -0.46 - 0.54 * s, -0.56 + 0.43 * s), air)
      lower.lerp(new T.Vector3(-0.38 * s, -0.85, -0.28), air)
      upper.lerp(new T.Vector3(s, 0.02 - s * turn * 0.26, s * 0.2 + 0.34), spread)
      lower.lerp(new T.Vector3(s, -0.32 - s * turn * 0.32, 0.28 - s * 0.22), spread)
      upper.lerp(new T.Vector3(0.42 * s, -0.47, 0.76), push)
      lower.lerp(new T.Vector3(-0.24 * s, -0.84, 0.37), push)
      // Sit on the tail with both feet forward and wrap the arms around
      // the shins so the entire silhouette fits under the trailer.
      upper.lerp(new T.Vector3(0.02 * s, -0.65, -0.86), duck)
      lower.lerp(new T.Vector3(-0.49 * s, -0.39, -0.79), duck)
      const elbow = shoulder.clone().addScaledVector(upper.normalize(), 0.321)
      const wrist = elbow.clone().addScaledVector(lower.normalize(), 0.293)
      span(arm, shoulder, elbow)
      span(fore, elbow, wrist)
    }
    this.dust.update(r)
    if (r.mode === 'crash') wipeout(this, r)
  }
}
