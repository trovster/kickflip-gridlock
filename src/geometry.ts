import * as T from 'three'

export const pi = Math.PI
export const lit = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
const cube = new T.BoxGeometry()
const cylinders = new Map<string, T.CylinderGeometry>()
const balls = new T.SphereGeometry(1, 14, 10)
const v = new T.Vector3(),
  w = new T.Vector3(),
  scale = new T.Vector3(),
  up = new T.Vector3(0, 1, 0)
const mat = new T.Matrix4(),
  rot = new T.Quaternion(),
  euler = new T.Euler(),
  nm = new T.Matrix3(),
  col = new T.Color()
export type Point = [number, number, number]

// Limb meshes run along local +Y, with a unit length between joints.
export function span(m: T.Object3D, a: T.Vector3, b: T.Vector3) {
  v.subVectors(b, a)
  m.position.copy(a)
  m.scale.y = v.length()
  m.quaternion.setFromUnitVectors(up, v.normalize())
}

// Bend a pair of limbs towards a guide, keeping the hand or foot planted.
export function bend(a: T.Vector3, b: T.Vector3, guide: T.Vector3, length: number) {
  const axis = b.clone().sub(a)
  const half = axis.length() * 0.5
  axis.normalize()
  guide.addScaledVector(axis, -guide.dot(axis)).normalize()
  return a
    .clone()
    .lerp(b, 0.5)
    .addScaledVector(guide, Math.sqrt(Math.max(0, length * length - half * half)))
}

// Bake the immobile pieces of each city block (or vehicle) into a single indexed mesh.
export class Batch {
  p: number[] = []
  n: number[] = []
  c: number[] = []
  i: number[] = []
  add(
    geo: T.BufferGeometry,
    color: number,
    x: number,
    y: number,
    z: number,
    a: number,
    b: number,
    c: number,
    q: T.Quaternion,
  ) {
    const { position, normal } = geo.attributes,
      off = this.p.length / 3
    mat.compose(v.set(x, y, z), q, scale.set(a, b, c))
    nm.getNormalMatrix(mat)
    col.setHex(color)
    for (let i = 0; i < position.count; i++) {
      v.fromBufferAttribute(position, i).applyMatrix4(mat)
      this.p.push(v.x, v.y, v.z)
      v.fromBufferAttribute(normal, i).applyNormalMatrix(nm)
      this.n.push(v.x, v.y, v.z)
      this.c.push(col.r, col.g, col.b)
    }
    for (const index of geo.index!.array) this.i.push(index + off)
  }
  box(color: number, x: number, y: number, z: number, a: number, b: number, c: number, rx = 0, ry = 0, rz = 0) {
    this.add(cube, color, x, y, z, a, b, c, rot.setFromEuler(euler.set(rx, ry, rz)))
  }
  ball(color: number, x: number, y: number, z: number, a: number, b: number, c: number, rx = 0, ry = 0, rz = 0) {
    this.add(balls, color, x, y, z, a, b, c, rot.setFromEuler(euler.set(rx, ry, rz)))
  }
  rod(color: number, from: Point, to: Point, r: number, end = r, sides = 8) {
    const ratio = Math.round((100 * end) / r) / 100
    const key = sides + '/' + ratio
    if (!cylinders.has(key)) cylinders.set(key, new T.CylinderGeometry(ratio, 1, 1, sides))
    w.set(to[0] - from[0], to[1] - from[1], to[2] - from[2])
    const length = w.length()
    this.add(
      cylinders.get(key)!,
      color,
      from[0] + w.x / 2,
      from[1] + w.y / 2,
      from[2] + w.z / 2,
      r,
      length,
      r,
      rot.setFromUnitVectors(up, w.normalize()),
    )
  }
  quad(color: number, a: Point, b: Point, c: Point, d: Point) {
    const off = this.p.length / 3
    v.fromArray(b).sub(w.fromArray(a))
    w.set(c[0] - a[0], c[1] - a[1], c[2] - a[2])
    v.cross(w).normalize()
    col.setHex(color)
    this.p.push(...a, ...b, ...c, ...d)
    for (let i = 0; i < 4; i++) {
      this.n.push(v.x, v.y, v.z)
      this.c.push(col.r, col.g, col.b)
    }
    this.i.push(off, off + 1, off + 2, off, off + 2, off + 3)
  }
  mesh(cast = true, receive = true) {
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(this.p, 3))
    geo.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3))
    geo.setAttribute('color', new T.Float32BufferAttribute(this.c, 3))
    geo.setIndex(this.i)
    const mesh = new T.Mesh(geo, lit)
    mesh.castShadow = cast
    mesh.receiveShadow = receive
    return mesh
  }
}
export function paint(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  draw(c.getContext('2d')!)
  const t = new T.CanvasTexture(c)
  t.colorSpace = T.SRGBColorSpace
  t.anisotropy = 4
  return t
}

const shade = paint(128, 128, (g) => {
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  grad.addColorStop(0, '#0e0c0bd9')
  grad.addColorStop(0.48, '#110e0d86')
  grad.addColorStop(1, '#13121300')
  g.fillStyle = grad
  g.fillRect(0, 0, 128, 128)
})
const shadowMat = new T.MeshBasicMaterial({ map: shade, transparent: true, depthWrite: false })
export function shadow(width: number, length: number) {
  const m = new T.Mesh(new T.PlaneGeometry(width, length), shadowMat)
  m.rotation.x = -pi / 2
  m.position.y = 0.028
  return m
}

// A single translucent layer per block, depth tested against traffic and trees.
// The camera always faces downhill, so the quads can share a fixed XY plane.
const halo = new T.MeshBasicMaterial({
  map: paint(96, 96, (g) => {
    const radial = g.createRadialGradient(48, 48, 0, 48, 48, 48)
    radial.addColorStop(0, '#ffffffc0')
    radial.addColorStop(0.22, '#ffffff5a')
    radial.addColorStop(0.5, '#ffffff1b')
    radial.addColorStop(1, '#ffffff00')
    g.fillStyle = radial
    g.fillRect(0, 0, 96, 96)
  }),
  vertexColors: true,
  transparent: true,
  blending: T.AdditiveBlending,
  depthWrite: false,
  fog: false,
})
export class Halos {
  private layer = new Batch()
  private uv: number[] = []
  add(color: number, x: number, y: number, z: number, r: number) {
    this.layer.quad(color, [x - r, y - r, z], [x + r, y - r, z], [x + r, y + r, z], [x - r, y + r, z])
    this.uv.push(0, 0, 1, 0, 1, 1, 0, 1)
  }
  attach(group: T.Group) {
    if (!this.uv.length) return
    const mesh: T.Mesh = this.layer.mesh(false, false)
    mesh.geometry.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2))
    mesh.material = halo
    group.add(mesh)
  }
}
