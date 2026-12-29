import * as T from 'three'
import { Trees, furniture } from './streetscape'
import { Buildings, shopMaterial } from './buildings'
import { pavement, sidewalk } from './pavement'
import { Batch, Halos, pi, paint, type Point } from './geometry'
import { course, finish, junctions, random, road } from './run'

const ivory = 0xe8e1d5,
  dark = 0x2a2829,
  iron = 0x433d38,
  lamp = 0x262426
const texts = new Map<string, T.Material>()
function sign(
  group: T.Group,
  name: string,
  fg: string,
  bg: string,
  w: number,
  h: number,
  x: number,
  y: number,
  z: number,
  ry = 0,
) {
  const key = name + fg + bg
  if (!texts.has(key)) {
    const map = paint(512, 96, (g) => {
      g.fillStyle = bg
      g.fillRect(0, 0, 512, 96)
      g.lineWidth = 3
      g.strokeStyle = fg
      g.strokeRect(5, 5, 502, 86)
      g.fillStyle = fg
      g.font = 'bold 60px "Barlow Condensed", sans-serif'
      g.textAlign = 'center'
      g.fillText(name, 256, 69, 459)
    })
    texts.set(key, new T.MeshBasicMaterial({ map }))
  }
  const m = new T.Mesh(new T.PlaneGeometry(w, h), texts.get(key))
  m.position.set(x, y, z)
  m.rotation.y = ry
  group.add(m)
}

// Arch a pair of strips along each midrib. A cut-out texture supplies the
// narrow, drooping leaflets, including their shadows on the footway.
const blades = paint(512, 128, (g) => {
  const r = random(4687)
  for (const side of [-1, 1]) {
    for (let k = 0; k < 68; k++) {
      const t = k / 68
      const x = 490 * t + 3 * r()
      const length = (42 + 21 * r()) * Math.sin(t * pi) ** 0.62
      const sweep = Math.min(511 - x, length * (0.43 + t * 0.92))
      const tip = 64 + side * length
      g.beginPath()
      g.moveTo(x, 64)
      g.quadraticCurveTo(x + 0.16 * sweep, 64 + side * length * 0.63, x + sweep, tip)
      g.quadraticCurveTo(x + 0.26 * sweep + 5.4, 64 + side * length * 0.55, x + 5.8, 64)
      const green = Math.floor(119 + 105 * r() + 30 * t)
      g.fillStyle = `rgb(${green - 13},${green},${green - 25})`
      g.fill()
    }
  }
  g.fillStyle = '#f5f6ae'
  g.beginPath()
  g.moveTo(0, 59)
  g.lineTo(511, 64)
  g.lineTo(0, 69)
  g.fill()
})
const leaves = new T.MeshLambertMaterial({
  map: blades,
  alphaTest: 0.33,
  vertexColors: true,
  side: T.DoubleSide,
  emissive: 0x434621,
  emissiveMap: blades,
})

class Palms {
  private crowns = new Batch()
  private uv: number[] = []
  mesh() {
    const m = this.crowns.mesh()
    m.geometry.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2))
    m.material = leaves
    return m
  }
  add(b: Batch, side: number, s: number, h: number, r: () => number, comic: boolean) {
    const x = side * 9.84,
      y = road(s),
      z = -s
    const trunk = (t: number): Point => [x - side * 0.45 * t, y + h * t, z - 0.3 * t]
    const top = trunk(1)
    b.rod(0x695449, trunk(0), top, 0.212, 0.132)
    b.rod(0x59483b, trunk(0.89), top, 0.16, 0.32)
    if (comic) {
      // A folded ribbon per palm leaf, catching the sun along one edge.
      for (let j = 0; j < 14; j++) {
        const a = j * 2.4 + s, dx = Math.cos(a), dz = Math.sin(a)
        const reach = 2.45 + r(), bend = 2.1 + r() - j * 0.13
        const point = (t: number, edge: number): Point => [
          top[0] + dx * t * reach - edge * dz,
          top[1] + 3.7 * t * (1 - t) - bend * t * t - 0.54 * Math.abs(edge),
          top[2] + dz * t * reach + edge * dx,
        ]
        for (const d of [-1, 1]) {
          const c = d > 0 ? 0x74aa3d : 0x27794a
          b.quad(c, top, point(0.45, 0), point(0.45, d * 0.42), point(0.15, d * 0.19))
          b.quad(c, point(0.45, 0), point(1, 0), point(0.76, d * 0.26), point(0.45, d * 0.42))
        }
      }
      return
    }
    for (let j = 0; j < 19; j++) {
      const t = 0.04 + j * 0.049
      b.rod(j % 2 ? 0x594a41 : 0x816955, trunk(t), trunk(t + 0.012), 0.224 - t * 0.08, 0.216 - t * 0.08)
    }
    for (let j = 0; j < 24; j++) {
      const a = j * 2.4 + s,
        dx = Math.cos(a),
        dz = Math.sin(a)
      const reach = (j < 15 ? 2.48 : 1.46) + 0.83 * r()
      const height = j / 5.7 - 2.38 + 0.62 * r()
      const color = [0x98a366, 0xe7db77, 0x8f9d5e, 0xbec97a, 0xe6e381, 0xaaae68][j % 6]
      const along = (t: number, edge = 0): Point => {
        const width = 0.5 * edge
        const length = reach * (t * 1.7 - t * t * 0.7)
        return [
          top[0] + dx * length + dz * width,
          top[1] + height * t + 4.43 * t * (1 - t) - Math.abs(width) * 0.87,
          top[2] + dz * length - dx * width,
        ]
      }
      for (let k = 0; k < 7; k++) {
        const t = k / 7,
          u = (k + 1) / 7
        for (const edge of [-1, 1]) {
          this.crowns.quad(color, along(t), along(t, edge), along(u, edge), along(u))
          const v = 0.5 + edge * 0.5
          this.uv.push(t, 0.5, t, v, u, v, u, 0.5)
        }
      }
    }
  }
}

function pole(b: Batch, side: number, s: number, next: number | undefined) {
  const x = side * 9.39,
    y = road(s),
    z = -s
  b.rod(iron, [x, y, z], [x, y + 8.12, z], 0.088, 0.062)
  b.rod(iron, [x, y + 7.21, z], [x - side * 2.08, y + 7.84, z], 0.045)
  b.rod(iron, [x, y + 7.84, z], [x - side * 2.42, y + 7.84, z], 0.046)
  b.box(lamp, x - side * 2.57, y + 7.84, z, 0.87, 0.145, 0.383)
  b.box(0xdad3c6, x - side * 2.57, y + 7.751, z, 0.74, 0.046, 0.307)
  b.rod(iron, [x, y, z], [x, y + 0.845, z], 0.197, 0.116)
  b.box(0x473f35, x, y + 6.92, z, 1.922, 0.099, 0.141)
  for (const dx of [-0.749, 0.748]) {
    let start: Point = [x + dx, y + 7.03, z]
    b.rod(0x625c4d, [x + dx, y + 6.936, z], start, 0.071)
    if (next === undefined || course.id === 'london' || course.id === 'paris' || course.id === 'shanghai') continue
    for (let j = 1; j <= 6; j++) {
      const t = j / 6
      const end: Point = [x + dx, y + 7.03 + (road(next) - y) * t - 0.58 * Math.sin(t * pi), z - t * (next - s)]
      b.rod(0x3b3534, start, end, 0.014, 0.014, 4)
      start = end
    }
  }
}

const lens = new T.MeshBasicMaterial({ vertexColors: true })
function lights(b: Batch, g: T.Group, s: number, index: number) {
  const y = road(s),
    z = -s + 8,
    signals = new Batch(),
    green = course.crossings[index] === 'ramp'
  for (const side of [-1, 1]) {
    const x = 9.48 * side
    b.rod(iron, [x, y - 0.5, z], [x, y + 6.51, z], 0.112, 0.077)
    b.rod(iron, [x, y + 6.256, z], [side * 3.3, y + 6.256, z], 0.074)
    b.rod(iron, [x, y + 5.87, z], [side * 7.68, y + 6.256, z], 0.041)
    for (const dx of [3.58, 8.98]) {
      const sx = side * dx
      b.box(0x9c7833, sx, y + 5.56, z, 0.48, 1.43, 0.24)
      b.box(lamp, sx, y + 5.56, z + 0.14, 0.432, 1.364, 0.186)
      for (let j = 0; j < 3; j++) {
        const sy = y + 5.97 - 0.413 * j
        b.rod(0x171718, [sx, sy, z + 0.2], [sx, sy, z + 0.331], 0.17, 0.174, 12)
        b.box(0x232220, sx, sy + 0.165, z + 0.317, 0.29, 0.038, 0.239)
        if (j === (green ? 2 : 0)) {
          signals.rod(green ? 0x319f6d : 0xf5401e, [sx, sy, z + 0.33], [sx, sy, z + 0.341], 0.145, 0.145, 12)
          signals.rod(green ? 0x9effbe : 0xff9264, [sx, sy, z + 0.34], [sx, sy, z + 0.351], 0.091, 0.091, 12)
        }
      }
    }
    if (side > 0)
      sign(
        g,
        course.streets[index],
        course.id === 'london' ? '#161619' : '#e7e5d9',
        course.id === 'london'
          ? '#f6f2e5'
          : course.id === 'paris' || course.id === 'tokyo' || course.id === 'shanghai'
            ? '#19447b'
            : '#35544c',
        2.32,
        0.54,
        side * 6.52,
        y + 6.286,
        z + 0.14,
      )
    b.rod(0x9a3829, [x, y + 0.09, z + 2], [x, y + 0.98, z + 2], 0.155)
    b.rod(0xa74931, [x, y + 0.895, z + 2], [x, y + 1.057, z + 2], 0.21, 0.074)
    b.rod(0x763729, [x - 0.23, y + 0.68, z + 2], [x + 0.23, y + 0.68, z + 2], 0.105)
  }
  const glow: T.Mesh = signals.mesh(false, false)
  glow.material = lens
  g.add(glow)
}

function streetBlock(start: number, end: number, index: number, facade: T.MeshLambertMaterial, comic: boolean) {
  const g = new T.Group(),
    b = new Batch(),
    shops = new Buildings(facade, comic),
    halos = new Halos(),
    trees = new Trees(),
    palms = new Palms(),
    r = random(623 + course.seed + index)
  const { id } = course
  const last = index === junctions.length
  const boulevard = ['london', 'tokyo', 'paris', 'shanghai'].includes(id)
  const n = Math.round((end - start) / (id === 'cape' ? 8 : id === 'sydney' || id === 'london' ? 9.6 : 12)),
    width = (end - start) / n
  for (const side of [-1, 1]) {
    for (let k = 0; k < n; k++) {
      const at = start + (k + 0.5) * width
      if (last && id !== 'sf' && at > finish - 19) continue
      if (id === 'rio' && at < 40) continue
      const seed = Math.floor(r() * 80) + k
      shops.add(b, side, at, width, k === 2 && index === 0 ? (side > 0 ? 5 : 2) : seed, r, k === 0 && index > 0)
      const x = side * 9.646,
        y = road(at)
      if (boulevard && k % 3 === 1) {
        furniture(b, side, at, halos)
      } else if (k % 3 === 1) {
        b.rod(0x284e50, [x, y, -at], [x, y + 1.153, -at], 0.314)
        b.rod(iron, [x, y + 0.96, -at], [x, y + 1.07, -at], 0.355)
      } else {
        b.rod(iron, [x, y, -at], [x, y + 1.37, -at], 0.047)
        b.box(iron, x, y + 1.399, -at, 0.234, 0.366, 0.195)
      }
    }
    const offset = side > 0 ? 8 : 15
    const edge = last && id !== 'sf' ? finish - 10 : end
    for (let s = start + offset; s < edge; s += 28) {
      if ((id === 'rio' && s < 35) || id === 'paris' || id === 'shanghai') continue
      const next = s + 28 < edge ? s + 28 : index < junctions.length ? end + 18 + offset : undefined
      pole(b, side, s, next)
    }
    for (let s = start + (side > 0 ? 3 : 10); s < edge - 1; s += id === 'paris' ? 14 : id === 'rio' ? 15.4 : 21.6) {
      if (id === 'rio' && side === 1 && s < 35) continue
      if (id === 'sf' || id === 'rio' || id === 'cape' || (id === 'sydney' && side < 0))
        palms.add(b, side, s, 6.3 + r() * 3.1, r, comic)
      else if (id !== 'tokyo') trees.add(b, side, s, r, comic)
    }
    if (id === 'rio' && index === 0) {
      // Stone terrace and stepping retaining walls around the lookout.
      for (let k = 0; k < 13; k++) {
        const s = k * 4 - 8,
          ground = road(s),
          top = side > 0 && s < 33 ? 0.47 : ground + 1.62
        b.box(0x807263, side * 21, top - 4.9, -s, 18, 9.8, 4.01)
        for (let j = 0; j < 3; j++)
          b.box(j % 2 ? 0xb39c7c : 0x937c65, side * 11.89, top - 0.34 - j * 0.69, -s, 0.24, 0.675, 3.98)
        for (let j = 0; j < 4; j++) {
          b.ball(j % 2 ? 0x3e562e : 0x7d843b, side * (11.2 + r() * 0.4), ground + 0.24 + r(), j - 2 - s, 0.86, 1.96, 0.99)
          b.ball(j % 2 ? 0x475b36 : 0x647b44, side * (16 + r() * 4), top + 0.15, j - 2 - s, 2.17, r() * 2.78, 1.62)
        }
        b.rod(iron, [side * 12, top, -s], [side * 12, top + 1.07, -s], 0.06)
        b.box(iron, side * 12, top + 1.07, -s, 0.068, 0.064, 4.06)
      }
    }
    if (last && id !== 'sf') {
      // A promenade wraps the last few metres of the slope.
      const y = road(finish + 12)
      b.box(0x887f72, side * 37, y - 0.19, -finish - 9, 50, 0.62, 64)
      for (let k = 0; k < 9; k++) {
        const s = finish - 14 + k * 6,
          x = side * (13 + (k % 2) * 2)
        const h = road(s)
        b.box(0x8c7964, x, h - 1.16, -s, 3.36, 3.47, 4.71)
        b.box(0xbaa68c, x, h + 0.56, -s, 3.53, 0.13, 4.91)
        for (let j = -2; j <= 2; j++) b.ball(j % 2 ? 0x436545 : 0x606e36, x, h + 0.68, j * 0.83 - s, 1.18, 0.52, 0.79)
        if (k % 2 === 0) {
          if (id === 'cape' || id === 'sydney' || id === 'rio') palms.add(b, side, s, 6.4 + 2 * r(), r, comic)
          else if (id !== 'tokyo') trees.add(b, side, s, r, comic)
          else furniture(b, side, s, halos)
        }
        if (k % 2 === 1 && id !== 'rio') furniture(b, side, s, halos)
      }
      for (let j = 0; j < 7; j++) {
        const x = side * (22 + j * 5)
        b.box(0x575357, x, y + 0.21, -finish - 18, 0.109, 1.86, 34)
        b.box(0xddc6b6, x + side * 2.53, y + 0.034, -finish - 9, 5.05, 0.14, 14)
        b.rod(iron, [x, y, -finish - 12], [x, y + 4.6, -finish - 12], 0.072)
        b.ball(0xffefc4, x, y + 4.66, -finish - 12, 0.244, 0.29, 0.244)
      }
    }
  }
  g.add(sidewalk(b, start, end), shops.mesh())
  halos.attach(g)
  const fronds = palms.mesh()
  if (fronds.geometry.attributes.position.count) g.add(fronds)
  if (trees.b.i.length) g.add(trees.mesh())
  if (index < junctions.length) lights(b, g, junctions[index], index)
  g.add(b.mesh())
  return g
}

function goal(comic: boolean) {
  const b = new Batch(),
    g = new T.Group(),
    palms = new Palms(),
    y = road(finish)
  const sf = course.id === 'sf'
  if (sf) for (const s of [-1, 1]) b.box(iron, s * 8.589, y + 3, -finish, 0.243, 6.65, 0.243)
  if (sf) b.box(dark, 0, y + 5.42, -finish, 17.39, 1.67, 0.211)
  for (let j = 0; j < 4; j++)
    for (let i = 0; i < 42; i++) {
      const c = (j + i) % 2 ? ivory : dark
      const x = (i - 20.5) * 0.416
      if (sf) b.box(c, x, y + 4.8 + j * 0.409, -finish + 0.131, 0.417, 0.414, 0.081)
      b.box(
        c,
        x,
        road(finish - j * 0.42) + 0.029,
        -finish + j * 0.42,
        0.42,
        0.034,
        0.42,
        -Math.atan(course.grades[junctions.length]),
      )
    }
  if (!sf) {
    for (const side of [-1, 1]) {
      const x = side * 8.75
      b.rod(iron, [x, y, -finish], [x, y + 5.6, -finish], 0.078)
      for (let j = 0; j < 11; j++)
        for (let i = 0; i < 3; i++)
          b.box((i + j) % 2 ? ivory : dark, x + side * (i + 0.5) * 0.36, y + 5.36 - j * 0.362, -finish, 0.365, 0.364, 0.09)
      sign(g, 'FINISH', '#252627', '#e9ab41', 2.81, 0.79, x, y + 1.16, -finish + 0.12)
    }
  }
  const wharf = road(finish + 34)
  if (course.id === 'shanghai') {
    // A narrow stone quay leaves the river and its reflections in view.
    b.box(0x756c76, 0, wharf - 0.58, -finish - 34, 123, 1.25, 14)
    for (let i = -22; i <= 22; i++) {
      b.box(0x463c46, i * 2.7, wharf + 0.54, -finish - 40, 0.09, 1.12, 0.09)
      if (i % 3 === 0) b.box(0xffc375, i * 2.7, wharf + 1.1, -finish - 40, 0.26, 0.18, 0.26)
    }
    b.box(0xbd9960, 0, wharf + 1.06, -finish - 40, 120, 0.083, 0.1)
    g.add(b.mesh())
    return g
  }
  b.box(0x82786b, 0, wharf - 0.074, -finish - 54, 93, 0.2, 54)
  const plank = [0xa79b8b, 0x9e9284, 0xa39587, 0xaca091, 0x9f9181]
  for (let j = 0; j < 128; j++) {
    b.box(plank[j % plank.length], 0, wharf + 0.039, -finish - 27.2 - j * 0.42, 93, 0.04, 0.408)
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      if (sf || course.id === 'cape' || course.id === 'rio')
        palms.add(b, side, finish + 29 + 7 * i, 6.2 + i * 0.51, random(107 + i * 5), comic)
      b.box(0xa05232, side * 7.62, wharf + 0.54, -finish - 31 - i * 7, 0.76, 0.11, 3)
      b.box(0xa05232, side * 7.94, wharf + 0.88, -finish - 31 - i * 7, 0.115, 0.65, 3)
      for (const off of [-1, 1]) b.box(iron, side * 7.62, wharf + 0.28, -finish - 31 - i * 7 + off, 0.53, 0.53, 0.11)
    }
  }
  for (let i = -12; i <= 12; i++) {
    b.box(iron, i * 2, wharf + 0.681, -finish - 54, 0.094, 1.28, 0.094)
    b.box(0x836344, i * 2, wharf + 0.512, -finish - 44, 0.234, 0.98, 0.234)
    b.box(ivory, i * 2, wharf + 0.941, -finish - 44, 0.244, 0.172, 0.244)
  }
  b.box(iron, 0, wharf + 1.3, -finish - 54, 49, 0.12, 0.117)
  b.box(iron, 0, wharf + 0.52, -finish - 54, 49, 0.061, 0.077)
  if (sf) sign(g, 'FINISH', '#fffdf7', '#272729', 6.356, 1.7, 0, y + 5.421, -finish + 0.191)
  g.add(b.mesh())
  if (sf || course.id === 'rio' || course.id === 'cape') g.add(palms.mesh())
  return g
}
export function street(scene: T.Scene, comic = false) {
  texts.clear()
  const facade = shopMaterial(comic)
  pavement(scene, comic)
  scene.add(goal(comic))
  const groups = [...junctions, finish + 34].map((s, i) => {
    const start = i ? junctions[i - 1] + 9 : -20
    const group = streetBlock(start, s - 9, i, facade, comic)
    scene.add(group)
    return { group, start, end: s }
  })
  return (s: number) => {
    for (const { group, start, end } of groups) group.visible = s >= start - 210 && s < end + 17
  }
}
