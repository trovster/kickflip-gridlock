import * as T from 'three'
import { Batch, paint, pi, shadow, span, type Point } from './geometry'
import { aerial, handstand } from './tricks'
import { dropBoard } from './drop'
import { scuff, wipeout } from './wipeout'
import { type Run, christAir, clamp, mix, smooth, slope, lift } from './run'
import { defaults, helmets, type Gear } from './gear'
import { deckPrint, helmetPrint } from './prints'
import { RiderRig } from './rig'

function board(print: T.Material) {
  const base = new Batch()
  const uv: number[] = []
  const b = new Batch()
  // Sample quarter-ellipses around the kicks so a close-up keeps a round nose and tail.
  const tip = Array.from({ length: 13 }, (_, j) => (j * pi) / 24)
  const front = tip.map((a) => -0.36 - 0.12 * Math.cos(a))
  const halfWidths = tip.map((a) => 0.004 + 0.109 * Math.sin(a))
  const xs = [...front, -0.3, 0.3, ...front.map((z) => -z).reverse()]
  const widths = [...halfWidths, 0.113, 0.113, ...halfWidths.slice().reverse()]
  const point = (i: number, sign: number, h: number): Point => [
    widths[i] * sign,
    h + Math.max(0, Math.abs(xs[i]) - 0.3) * 0.34,
    xs[i],
  ]
  for (let i = 0; i < xs.length - 1; i++) {
    b.quad(0x2e2f32, point(i, -1, 0), point(i + 1, -1, 0), point(i + 1, 1, 0), point(i, 1, 0))
    base.quad(0xffffff, point(i, -1, -0.018), point(i, 1, -0.018), point(i + 1, 1, -0.018), point(i + 1, -1, -0.018))
    for (const j of [i, i + 1]) {
      const half = ((j === i ? 1 : -1) * widths[j]) / 0.226
      const v = 0.5 - xs[j] / 0.96
      uv.push(0.5 + half, v, 0.5 - half, v)
    }
    for (const s of [-1, 1])
      b.quad(0xc99769, point(i, s, 0), point(i, s, -0.018), point(i + 1, s, -0.018), point(i + 1, s, 0))
  }
  for (const s of [-1, 1]) {
    const z = 0.287 * s
    b.box(0xc99769, 0, 0.052, s * 0.479, 0.009, 0.018, 0.003)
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
  const deck = b.mesh()
  const face: T.Mesh = base.mesh()
  face.geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  // The end held in the hand becomes the rear kick after the drop.
  face.geometry.rotateY(pi)
  face.material = print
  deck.add(face)
  return deck
}

type HelmetMesh = T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>

function helmet(model: T.Group) {
  const shell = model.getObjectByName('HelmetShell') as HelmetMesh
  const straps = model.getObjectByName('HelmetStraps') as HelmetMesh
  const trim = model.getObjectByName('HelmetTrim') as HelmetMesh
  shell.material = shell.material.clone()
  shell.material.color.set(helmets[defaults.helmet][1])
  const head = new T.Group()
  // The supplied skater ends at the beanie. Close the scalp behind the vents.
  const liner = new Batch()
  liner.ball(0x282122, 0, 0.024, -0.003, 0.088, 0.067, 0.103)
  liner.ball(0x302524, 0, -0.012, 0.044, 0.082, 0.073, 0.061)
  head.add(shell, straps, trim, liner.mesh())
  for (const mesh of [shell, straps, trim]) mesh.castShadow = mesh.receiveShadow = true
  return { head, shell }
}

function print(material: T.MeshPhongMaterial | T.MeshStandardMaterial, url: string, channel = 0) {
  // Rasterise the whole SVG at its intrinsic resolution. Mobile WebKit can
  // otherwise upload only a thumbnail-sized rectangle in a corner of the map.
  const image = new T.ImageLoader().load(url, (loaded) => {
    if (pending.get(material) !== loaded) return
    pending.delete(material)
    const { naturalWidth: w, naturalHeight: h } = loaded
    const map = paint(w, h, (g) => g.drawImage(loaded, 0, 0, w, h))
    map.channel = channel
    if (channel === 1) map.wrapS = T.RepeatWrapping
    material.map?.dispose()
    material.map = map
    material.color.set(0xffffff)
    material.needsUpdate = true
  })
  pending.set(material, image)
}
const pending = new WeakMap<T.Material, HTMLImageElement>()

export class Skater {
  root = new T.Group()
  body = new T.Group()
  contact = shadow(0.98, 1.83)
  skid = shadow(1.2, 1.91)
  dust = scuff()
  private helmet: ReturnType<typeof helmet>
  private graphic = new T.MeshPhongMaterial({ color: 0x552883, shininess: 24, side: T.DoubleSide })
  private gear?: Gear
  deck = board(this.graphic)
  shirt = new T.Object3D()
  head: T.Group
  limbs = [-1, 1].map((sign) => ({
    sign,
    thigh: new T.Object3D(),
    shin: new T.Object3D(),
    foot: new T.Object3D(),
    arm: new T.Object3D(),
    fore: new T.Object3D(),
  }))
  readonly rig: RiderRig

  constructor(model: T.Group) {
    this.helmet = helmet(model)
    this.head = this.helmet.head
    this.rig = new RiderRig(model)
    this.rig.dress(defaults)
    this.root.add(this.body, this.contact, this.skid, this.dust.group)
    this.body.add(this.deck, this.shirt, this.head, model)
    for (const l of this.limbs) this.body.add(l.thigh, l.shin, l.foot, l.arm, l.fore)
  }

  dress(gear: Gear) {
    this.rig.dress(gear)
    if (this.gear?.helmet !== gear.helmet) print(this.helmet.shell.material, helmetPrint(gear.helmet), 1)
    if (this.gear?.deck !== gear.deck) print(this.graphic, deckPrint(gear.deck))
    this.gear = { ...gear }
  }

  // The nose of the board rests beneath the skater’s hand.
  stand() {
    this.root.position.set(0, 0, 0)
    this.root.rotation.set(0, 0, 0)
    this.body.position.set(0, 0, 0)
    this.body.rotation.set(0, 0, 0)
    this.contact.visible = this.skid.visible = this.dust.group.visible = false
    dropBoard(this, 0, 0, 0, true)
    this.rig.pose(this)
  }

  pose(r: Run, time: number, reduce = false) {
    const t = r.clock
    const turn = r.vx / 7.1
    const special = r.slow && r.move >= christAir
    const air = Math.sin(pi * r.progress),
      action = special ? 0 : Math.sin(pi * r.flip)
    const duck = r.duck,
      land = Math.sin((pi * r.landed) / 0.32)
    const push = r.push * (1 - duck) * (1 - air)
    const twist = Math.sin(r.spinYaw * 0.5)
    const lean = (-0.21 - 0.28 * turn + 0.026 * Math.sin(t * 3)) * (1 - duck)
    const angle = slope(r.s)
    const pitch = r.onRamp && !r.inAir ? Math.atan(Math.tan(angle) + lift(r.s + 0.5) - lift(r.s - 0.5)) : angle
    this.root.rotation.x = pitch
    this.body.position.set(0, r.y * Math.cos(pitch), -r.y * Math.sin(pitch))
    this.body.rotation.set(0, r.spinYaw - turn * 0.33 - 0.065 * (1 - duck), 0, 'YXZ')
    this.skid.visible = false
    this.contact.rotation.z = 0
    this.contact.scale.setScalar(1 + air * 0.18)
    this.contact.visible = r.y < 0.55 || r.onRamp
    this.contact.position.set(0, 0.03 + (r.onRamp ? r.y : 0), 0)

    const pop = 0.37 * Math.sin(2 * pi * r.progress) * (r.big ? 0.55 : 1)
    const spin = special ? 0 : smooth(r.flip) * pi * 2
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
      mix(0.84 + bounce - 0.126 * land + 0.046 * air + 0.038 * action, 0.323, duck) - 0.096 * push,
      0.033 - duck * 0.125,
    )
    this.shirt.position.copy(hips)
    const yaw = (-0.59 + 0.12 * turn - 0.12 * air + 0.11 * Math.sin(t * 2.9) * Math.abs(turn)) * (1 - duck)
    const bend = mix(-0.59 - 0.14 * Math.abs(turn) + 0.34 * air - 0.12 * land + 0.025 * Math.cos(3 * t), 1.54, duck)
    this.shirt.rotation.set(bend - 0.24 * push, yaw + 0.37 * twist, lean, 'ZXY')
    const onShirt = (x: number, y: number, z: number) =>
      new T.Vector3(x, y, z).applyQuaternion(this.shirt.quaternion).add(hips)
    this.head.position.copy(onShirt(0, 0.747, -0.058))
    this.head.rotation.set(mix(-0.03, 1.12, duck), (-0.05 - 0.24 * turn + 0.58 * twist) * (1 - duck), lean * 0.72)

    for (const { sign: s, thigh, shin, foot, arm, fore } of this.limbs) {
      // The shoes stay planted fore and aft until the flick. Solve each
      // two-link leg from the moving hip and ankle, knees pointing outwards.
      const hip = hips.clone().add(new T.Vector3(s * mix(0.049, 0.095, duck), 0, s * 0.084 * (1 - duck)))
      const z = mix(s * (0.264 + 0.062 * action), -0.875, duck)
      foot.position.set(
        mix(-0.027 + (s < 0 ? 0.24 : -0.108) * action, 0.114 * s, duck),
        0.121 + duck * 0.045 + air * 0.113 + action * (s < 0 ? 0.3 : 0.216) - Math.sin(pop) * z,
        z,
      )
      foot.rotation.set(
        mix(pop, 1.36, duck),
        mix(0.17 - s * 0.2 + s * 0.5 * action, pi / 2, duck),
        -turn * 0.085 + action * s * 0.28,
      )
      const ankle = foot.position.clone().add(new T.Vector3(-0.021, 0.092, 0).applyQuaternion(foot.quaternion))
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
      const spread = clamp(
        0.055 + Math.abs(turn) * 0.84 + action * 0.66 + 0.05 * Math.sin(4 * t + s) + 0.54 * Math.abs(twist),
      )
      const upper = new T.Vector3(s * 0.53, -0.72, s * 0.53)
      // Reach downhill with the lead arm and trail the other hand clear of the back knee.
      const lower = new T.Vector3(-0.24 * s, -0.86, -0.25 + s * 0.31)
      upper.lerp(new T.Vector3(0.46 * s, -0.46 - 0.54 * s, -0.56 + 0.43 * s), air)
      lower.lerp(new T.Vector3(-0.38 * s, -0.85, -0.28), air)
      upper.lerp(new T.Vector3(s, 0.02 - s * turn * 0.26, s * 0.2 + 0.34), spread)
      lower.lerp(new T.Vector3(s, -0.32 - s * turn * 0.32, 0.28 - s * 0.22), spread)
      upper.lerp(new T.Vector3(0.42 * s, -0.47, 0.76), push)
      lower.lerp(new T.Vector3(-0.24 * s, -0.84, 0.37), push)
      // Feet first, back flat to the deck and hands alongside the thighs.
      upper.lerp(new T.Vector3(0.29 * s, -0.08, -1), duck)
      lower.lerp(new T.Vector3(-0.17 * s, -0.09, -1), duck)
      const elbow = shoulder.clone().addScaledVector(upper.normalize(), 0.321)
      const wrist = elbow.clone().addScaledVector(lower.normalize(), 0.293)
      span(arm, shoulder, elbow)
      span(fore, elbow, wrist)
    }
    if (special) aerial(this, r)
    if (r.invert) handstand(this, r)
    if (r.mode === 'title' || r.dropping) dropBoard(this, r.mode === 'title' ? 0 : r.dropTime, pitch, time)
    this.dust.update(r)
    if (r.mode === 'crash') wipeout(this, r)
    this.rig.pose(this, r, reduce)
  }
}
