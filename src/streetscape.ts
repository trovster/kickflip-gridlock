import * as T from 'three'
import { Batch, paint, type Halos, type Point } from './geometry'
import { course, random, road } from './run'

// Cutout sprays on crossed planes keep leaf edges and dappled shadows
// without a separate mesh for each branch.
const crown = paint(256, 256, (g) => {
  const rand = random(816)
  for (let i = 0; i < 3800; i++) {
    const a = rand() * 6.283,
      r = 121 * Math.sqrt(rand())
    const x = 128 + r * Math.sin(a),
      y = 128 + r * Math.cos(a)
    if (rand() < (r / 123) ** 6) continue
    const n = 128 + rand() * 106 + 18 * (1 - y / 128)
    g.fillStyle = 'rgb(' + n + ',' + n + ',' + n + ')'
    g.beginPath()
    g.ellipse(x, y, 3 + rand() * 6, 2.3, rand() * 6.28, 0, 6.283)
    g.fill()
  }
})
const foliage = new T.MeshLambertMaterial({
  map: crown,
  vertexColors: true,
  alphaTest: 0.45,
  side: T.DoubleSide,
  emissive: 0x162011,
})
const canopy = new T.SphereGeometry(1, 6, 4)
const upright = new T.Quaternion()
export class Trees {
  b = new Batch()
  uv: number[] = []
  mesh() {
    const m = this.b.mesh()
    m.geometry.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2))
    m.material = foliage
    return m
  }
  add(b: Batch, side: number, s: number, rand: () => number, comic: boolean) {
    const x = side * 9.8,
      y = road(s),
      z = -s,
      h = 4 + rand() * 1.6
    const colors =
      course.id === 'sydney'
        ? [0x9877c6, 0xc19de1, 0x78865f]
        : course.id === 'paris'
          ? [0xb87635, 0xd59b49, 0xa48137]
          : course.id === 'london'
            ? [0x676f4e, 0x7f854b, 0xa38a55]
            : [0x667d50, 0x7e8849, 0x60774b]
    b.rod(0x483d33, [x, y, z], [x, y + h, z], 0.17, 0.09)
    for (let i = 0; i < 7; i++) {
      const a = i * 2.4,
        reach = i === 6 ? 0 : 1.2 + rand() * 0.6
      const center: Point = [x + reach * Math.cos(a), y + h + 1.75 - reach + rand(), z + reach * Math.sin(a)]
      b.rod(0x58483f, [x, y + h * 0.58, z], center, 0.096, 0.03)
      if (comic) {
        const palette = course.id === 'london' ? [0x459454, 0x8bb439, 0xa0b94a] : colors
        b.add(canopy, palette[i % 3], ...center, 1.45, 1.28 + rand() * 0.72, 1.52, upright)
        continue
      }
      for (let j = 0; j < 3; j++) {
        const t = a + j * 1.05,
          r = 1.45 + rand() * 0.62
        const p = (u: number, v: number): Point => [
          center[0] + u * r * Math.cos(t) + v * 0.47,
          center[1] + v * r,
          center[2] + u * r * Math.sin(t) + v * 0.4,
        ]
        this.b.quad(colors[(i + j) % 3], p(-1, -1), p(1, -1), p(1, 1), p(-1, 1))
        this.uv.push(0, 0, 1, 0, 1, 1, 0, 1)
      }
    }
  }
}

export function furniture(b: Batch, side: number, s: number, halos: Halos) {
  const x = side * 9.97,
    y = road(s) + 0.17,
    z = -s
  if (course.id === 'london') {
    // Red telephone kiosk with a stepped crown and glazed panels.
    const red = 0xb11a1d
    b.box(red, x, y + 1.35, z, 1.22, 2.72, 1.22)
    b.box(0x271e20, x, y + 0.07, z, 1.27, 0.14, 1.27)
    b.box(red, x, y + 2.73, z, 1.3, 0.12, 1.3)
    b.ball(red, x, y + 2.76, z, 0.67, 0.18, 0.67)
    for (let j = 0; j < 3; j++)
      for (let k = 0; k < 8; k++) {
        b.box(0x28333a, x - side * 0.617, y + 0.38 + k * 0.25, z + (j - 1) * 0.33, 0.04, 0.205, 0.288)
        b.box(0x293038, x + (j - 1) * 0.33, y + 0.38 + k * 0.25, z + 0.617, 0.29, 0.205, 0.04)
      }
    b.box(0xffeed2, x, y + 2.5, z + 0.617, 1, 0.186, 0.04)
    b.box(0xffeed2, x - side * 0.617, y + 2.5, z, 0.04, 0.186, 1)
  } else if (course.id === 'paris') {
    b.rod(0x193332, [x, y, z], [x, y + 3.71, z], 0.13, 0.072)
    b.rod(0x283a37, [x, y + 3.55, z], [x, y + 3.75, z], 0.18, 0.37, 6)
    b.rod(0xffdf97, [x, y + 3.76, z], [x, y + 4.37, z], 0.32, 0.41, 6)
    b.rod(0x193332, [x, y + 4.38, z], [x, y + 4.75, z], 0.49, 0.041, 6)
  } else if (course.id === 'shanghai') {
    const iron = 0x302234
    b.rod(iron, [x, y, z], [x, y + 5.3, z], 0.13, 0.08)
    b.rod(0xae8245, [x, y, z], [x, y + 0.74, z], 0.23, 0.16)
    for (const d of [-1, 1]) {
      const u = x + d * 0.99
      b.rod(iron, [x, y + 4.7, z], [u, y + 5.06, z], 0.052)
      b.rod(iron, [x, y + 5.06, z], [u, y + 5.06, z], 0.053)
      b.rod(0xdaa461, [u, y + 4.15, z], [u, y + 5.07, z], 0.125)
      const first = b.c.length
      b.ball(0xff3722, u, y + 4.58, z, 0.45, 0.42, 0.45)
      halos.add(0xff6620, u, y + 4.58, z + 0.46, 1.74)
      b.rod(0xffaa35, [u, y + 4.16, z], [u, y + 3.91, z], 0.038, 0.072)
      for (let k = first; k < b.c.length; k++) b.c[k] *= 4
    }
    const first = b.c.length
    b.ball(0xffd895, x, y + 5.47, z, 0.24, 0.31, 0.24)
    halos.add(0xffce92, x, y + 5.47, z + 0.25, 1.58)
    for (let k = first; k < b.c.length; k++) b.c[k] *= 5
  } else if (course.id === 'tokyo') {
    const col = side > 0 ? 0xd1263a : 0x2652b3
    b.box(col, x, y + 1, z, 1.31, 2, 0.82)
    b.box(0xeacba8, x, y + 1.42, z + 0.422, 1.12, 0.94, 0.04)
    for (let j = -3; j <= 3; j++)
      for (let k = 0; k < 3; k++)
        b.box(k % 2 ? 0x3268ab : col, x + j * 0.15, y + 1.16 + k * 0.29, z + 0.45, 0.098, 0.21, 0.04)
    b.box(0x221d24, x, y + 0.39, z + 0.43, 0.95, 0.23, 0.05)
  }
}
