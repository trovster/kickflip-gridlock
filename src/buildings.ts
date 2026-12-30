import * as T from 'three'
import { Batch, paint, type Point } from './geometry'
import { course, random, road } from './run'

// One atlas for the whole route. Storeys, panes, shopfronts and enamel
// signs can be combined independently without a material per storefront.
export function shopMaterial(comic: boolean) {
  const night = course.id === 'tokyo'
  const bund = course.id === 'shanghai'
  const signs = bund
    ? ['#ffc672', '#991627', '#fce8c6', '#00695f']
    : night
      ? ['#fc80b3', '#ce1231', '#7cf7ff', '#284fd8']
      : comic ? ['#ffd345', '#126979', '#fff1c6', '#db372e'] : ['#e7dcc5', '#263441', '#e6bb6d', '#22201f']
  const atlas = paint(2048, 1024, (g) => {
    const rand = random(649)
    const rect = (color: string | CanvasGradient, x: number, y: number, w: number, h: number) => {
      g.fillStyle = color
      g.fillRect(x, y, w, h)
    }
    const shade = (w: number, h: number, start: string, end: string, horizontal = false) => {
      const grad = g.createLinearGradient(0, 0, horizontal ? w : 0, horizontal ? 0 : h)
      grad.addColorStop(0, start)
      grad.addColorStop(1, end)
      rect(grad, 0, 0, w, h)
    }
    for (let i = 0; i < 3; i++) {
      g.save()
      g.translate(0, i * 256)
      g.beginPath()
      g.rect(0, 0, 1024, 256)
      g.clip()
      rect('#f9f7f2', 0, 0, 1024, 256)
      if (comic) {
        rect('#ddd6e4', 0, 0, 1024, 10)
        g.restore()
        continue
      }
      if (i === 0) {
        for (let y = 0; y < 256; y += 8) {
          for (let x = y % 16 ? -10 : 0; x < 1024; x += 20) {
            const v = Math.floor(197 + 56 * rand())
            rect(`rgb(${v},${v - 6},${v - 8})`, x, y, 19, 7)
            rect('#2d262520', x, y, 19, 1)
          }
        }
      } else if (i === 2) {
        for (let y = 0; y < 256; y += 16) {
          rect('#8b8177', 0, y, 1024, 1)
          rect('#76665639', 0, y + 1, 1024, 2)
          rect('#ac997627', 0, y + 3, 1024, 3)
        }
      }
      for (let j = 0; j < 95; j++) {
        const x = rand() * 1024,
          y = rand() * 256,
          r = 8 + 82 * rand()
        const stain = g.createRadialGradient(x, y, 0, x, y, r)
        stain.addColorStop(0, '#43311f1a')
        stain.addColorStop(1, '#43311f00')
        rect(stain, x - r, y - r, r * 2, r * 2)
      }
      for (let j = 0; j < 720; j++) rect('#3926150b', rand() * 1024, 0, 2 + 6 * rand(), 130 * rand())
      shade(1024, 48, '#190e055e', '#190e0500')
      shade(48, 256, '#27140e55', '#27140e00', true)
      g.restore()
    }
    // Open curtains, lowered blinds and reflections of opposing roof lines.
    for (let i = 0; i < 16; i++) {
      g.save()
      g.translate(1024 + (i % 8) * 128, Math.floor(i / 8) * 192)
      if (comic) {
        rect('#fff1ce', 0, 0, 128, 192)
        rect((night || bund) && i % 3 === 0 ? '#ffb648' : i % 3 ? '#243353' : '#425d7a', 7, 7, 114, 178)
        rect('#fff1ce', 0, 74, 128, 6)
        if (i % 4 === 2) rect('#fff1ce', 61, 0, 6, 192)
        g.restore()
        continue
      }
      g.beginPath()
      g.rect(0, 0, 128, 192)
      g.clip()
      shade(128, 192, ['#d7d6d1', '#9caaa9', '#636564', '#c3b8a6'][i % 4], '#4b4541')
      if (bund) shade(128, 192, i % 3 ? '#424669' : '#fff6b6', i % 3 ? '#17172b' : '#ff9863')
      const roof = 118 * rand() + 25
      rect('#29262b4a', 0, roof, 128, 180)
      rect('#312a2c40', 0, roof - 26, 60, 35)
      for (let k = 0; k < 6; k++) rect('#23222626', k * 24, roof + 10, 10, 17)
      if (i % 3) {
        const h = rand() * 85 + 18
        rect(i % 2 ? '#847b71' : '#d6c9b6', 0, 0, 128, h)
        for (let y = 0; y < h; y += 5) rect('#382b244d', 0, y, 128, 1)
        rect('#372d298c', 0, h, 128, 3)
      } else {
        for (let j = 0; j < 7; j++) {
          rect('#e1d7cb58', j * 4, 0, 2 + 3 * rand(), 192)
          rect('#d3c6b956', 128 - j * 3, 0, 2 + 3 * rand(), 192)
        }
      }
      shade(128, 55, '#151415ea', '#1e1c1c00')
      shade(28, 192, '#181719b3', '#18171900', true)
      rect('#262224', 0, 91, 128, 6)
      rect('#bfb099', 0, 90, 128, 1)
      if (i % 4 === 2) rect('#332d2a', 61, 0, 6, 192)
      g.lineWidth = 12
      g.strokeStyle = '#282428'
      g.strokeRect(0, 0, 128, 192)
      g.restore()
    }
    for (let i = 0; i < 8; i++) {
      g.save()
      g.translate(1024 + (i % 4) * 256, 384 + Math.floor(i / 4) * 320)
      if (comic) {
        rect('#1b2039', 0, 0, 256, 320)
        rect('#385373', 9, 9, 238, 295)
        g.fillStyle = '#537497'
        g.beginPath()
        g.moveTo(9, 293)
        g.lineTo(175, 9)
        g.lineTo(243, 9)
        g.lineTo(71, 293)
        g.fill()
        rect('#19213c', 0, 60, 256, 9)
        rect('#19213c', 122, 0, 10, 320)
        if (i === 7) rect('#ffb934', 140, 169, 8, 59)
        g.restore()
        continue
      }
      shade(256, 320, i % 2 ? '#867f74' : '#646668', '#423c38')
      if (i === 2) {
        for (let y = 0; y < 320; y += 7) {
          rect('#271e1d99', 0, y, 256, 2)
          rect('#ffffee35', 0, y + 2, 256, 1)
        }
      } else {
        for (let j = 0; j < 6; j++) {
          rect('#1b17185c', 6 + j * 44, 165 + 34 * rand(), 40, 96)
          rect('#dbd3c823', 12 + j * 42, 0, 18, 186)
        }
        if (i === 7) {
          rect('#302b29', 35, 16, 185, 304)
          rect('#615c55', 46, 28, 164, 227)
          rect('#413e3a', 46, 263, 164, 44)
          rect('#cfc6ad', 55, 129, 7, 62)
        } else {
          rect('#262424', 0, 55, 256, 6)
          if (i % 3) rect('#282527', 124, 0, 7, 320)
        }
      }
      shade(256, 140, '#0c0a0cd6', '#25202000')
      shade(44, 320, '#0c0a0cb5', '#25202000', true)
      g.strokeStyle = '#201c1b'
      g.lineWidth = 15
      g.strokeRect(0, 0, 256, 320)
      g.restore()
    }
    for (const [i, shop] of course.shops.entries()) {
      const x = (i % 4) * 256,
        y = 768 + Math.floor(i / 4) * 64
      const light = i % 4 === 0 || i % 4 === 2
      rect(signs[i % 4], x, y, 256, 64)
      g.fillStyle = light ? '#32221a' : '#faf3da'
      g.font = comic ? '38px Anton, sans-serif' : i % 3 ? 'bold 32px sans-serif' : 'bold 35px serif'
      g.textAlign = 'center'
      g.fillText(shop, x + 128, y + 44, 217)
    }
    if (comic) return
    const pixels = g.getImageData(0, 0, 2048, 1024)
    for (let i = 0; i < pixels.data.length; i += 4) {
      const n = 24 * (rand() - 0.5)
      pixels.data[i] += n
      pixels.data[i + 1] += n
      pixels.data[i + 2] += n
    }
    g.putImageData(pixels, 0, 0)
  })
  const material = new T.MeshLambertMaterial({
    map: atlas,
    vertexColors: true,
    emissive: night ? 0x98929f : bund ? 0x73594e : comic ? 0x151424 : 0x393638,
    emissiveMap: atlas,
  })
  if (night) {
    // The bottom left of the atlas holds just the neon sign faces.
    material.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
         if (vMapUv.x < .5 && vMapUv.y < .25) totalEmissiveRadiance += .61 * diffuseColor.rgb;`,
      )
    }
  }
  return material
}

const palettes = {
  london: [0x754538, 0x8a6c54, 0x917050, 0x803d30, 0x623c33, 0x9b6047, 0x633e32, 0xc1b197],
  rio: [0xe08a4e, 0x529b9b, 0xe3b747, 0x7cafc4, 0xcc6042, 0xcc9279, 0x90a45b, 0xa77048],
  tokyo: [0x526483, 0x4c4759, 0x798190, 0xb1b4ba, 0x5c6b80, 0x664953, 0x304465],
  shanghai: [0xb79771, 0x855149, 0x8e806d, 0x603735, 0xd1b284, 0x8f4940, 0xb99b76, 0x523a37],
  sydney: [0xe2d3ad, 0xe5e0ce, 0xbb876a, 0x939f96, 0x90adbf, 0xc9bfb3, 0xe2cca2],
  paris: [0xdec8ad, 0xd2baa0, 0xdac9b5, 0xe9cf9c, 0xd7ba9c, 0xc6ada0, 0xe1d0b7],
  cape: [0xf7c34d, 0x2d98a0, 0xc55753, 0x7eaf76, 0x47bacc, 0xd68999, 0x987da6, 0xe7e0cd],
  sf: [0x985347, 0xb9b178, 0x894738, 0xc4a05c, 0xc9705c, 0x6b928b, 0xd59441, 0x7e443c, 0xbdae95, 0x777269],
}
const trims = [0xdacbb8, 0xe8dbc1, 0x574c41, 0xceba9d, 0x453933]
const stripes = [0x322e2e, 0x264144, 0x8a483d, 0x313e4e, 0x34302e]
const comicStripes = [0xd81924, 0x058577, 0xff9d00, 0x1465ac, 0xe54928]
const comicWalls = {
  sf: [0xe25840, 0xf1ba48, 0xc5573c, 0xf79c41, 0xff7956, 0x2fa6a2, 0xfabd38, 0xd35648, 0xf1bb85, 0x518fa0],
  london: [0xb34e32, 0xe39649, 0xd87245, 0xcb4938, 0xa54c37, 0xce613b, 0x904134, 0xf5d895],
}
const shopsides = [0x332e2a, 0x3c3432, 0x6b2924, 0x373435, 0xd3c5af]
const metal = 0x382f2b

export class Buildings {
  private facade: T.MeshLambertMaterial
  private comic: boolean
  constructor(material: T.MeshLambertMaterial, comic: boolean) {
    this.facade = material
    this.comic = comic
  }
  private tiles = new Batch()
  private uv: number[] = []

  mesh() {
    const mesh = this.tiles.mesh(false)
    mesh.geometry.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2))
    mesh.material = this.facade
    return mesh
  }

  add(b: Batch, side: number, at: number, w: number, i: number, r: () => number, corner: boolean) {
    const id = course.id,
      walls = this.comic && (id === 'sf' || id === 'london') ? comicWalls[id] : palettes[id]
    const wall = walls[i % walls.length]
    const trim = id === 'london' || id === 'paris' || id === 'cape' || id === 'sydney' ? 0xe1d7bd : trims[i % trims.length]
    const base = road(at),
      front = 12.32
    const level = Math.floor(r() * 3)
    const deco = id === 'shanghai' && (corner || i % 2 === 0)
    const floors = {
      sf: 3 + level,
      rio: 1 + level,
      london: 2 + (level % 2),
      sydney: 1 + (level % 2),
      tokyo: 4 + level * 2,
      shanghai: deco ? 5 + level : 2 + (level % 2),
      paris: 4 + (level % 2),
      cape: level % 2,
    }[id]
    const height = 4.6 + floors * 3.15,
      style = i % 5
    const brick = id === 'london' || (id === 'shanghai' && !deco) || (id === 'sf' && [0, 2, 4, 7].includes(i % 10))
    const tile = brick ? 0 : (id === 'sf' || id === 'sydney') && style === 1 ? 2 : 1
    const fascia = shopsides[Math.floor(r() * shopsides.length)]
    const shop = id === 'london' ? [0x194239, 0x4d1d22, 0x252632][i % 3] : id === 'cape' || id === 'rio' ? wall : fascia
    const n = i % 3 ? 4 : 5,
      spacing = w / n
    // Local x recedes from the kerb, local z runs uphill. The uphill
    // return of each corner store faces the camera across the intersection.
    const point = (x: number, y: number, z: number): Point => [side * (front + x), base + y, z - at]
    const box = (c: number, x: number, y: number, z: number, a: number, dy: number, d: number, rx = 0) =>
      b.box(c, ...point(x, y, z), a, dy, d, rx)
    const panel = (
      color: number,
      x: number,
      y: number,
      z: number,
      width: number,
      height: number,
      u: number,
      v: number,
      tw: number,
      th: number,
      end = false,
    ) => {
      const p = (dx: number, dy: number) => (end ? point(x + side * dx, y + dy, z) : point(x, y + dy, z + side * dx))
      this.tiles.quad(
        color,
        p(-width / 2, -height / 2),
        p(width / 2, -height / 2),
        p(width / 2, height / 2),
        p(-width / 2, height / 2),
      )
      const u0 = (u + 2) / 2048,
        u1 = (u + tw - 2) / 2048,
        v0 = 1 - (v + th - 2) / 1024,
        v1 = 1 - (v + 2) / 1024
      this.uv.push(u0, v0, u1, v0, u1, v1, u0, v1)
    }
    box(wall, 6.6, height / 2 - 1, 0, 13.2, height + 2, w - 0.012)
    box(trim, 6.52, height, 0, 13.49, 0.18, w)
    box(wall, 6.54, height + 0.26, 0, 13.43, 0.42, w)
    box(trim, 6.54, height + 0.49, 0, 13.79, 0.12, w + 0.055)
    if (id === 'london' || id === 'paris') {
      // Slate mansards, dormers and chimney pots along the party walls.
      const slate = id === 'london' ? 0x383337 : 0x465367
      box(slate, 5.7, height + 1.29, 0, 10.8, 2.25, w)
      for (let k = -1; k <= 1; k++) {
        const z = k * w * 0.31
        box(trim, 0.17, height + 1.24, z, 1.44, 1.64, 1.19)
        box(0x39404a, -0.58, height + 1.21, z, 0.05, 1.14, 0.84)
        box(slate, 0.16, height + 2.12, z, 1.66, 0.18, 1.45)
      }
      box(wall, 2.42, height + 2.38, w / 2 - 0.55, 2.26, 3.08, 0.72)
      for (let j = 0; j < 4; j++)
        b.rod(
          0x945a45,
          point(1.55 + j * 0.55, height + 3.88, w / 2 - 0.55),
          point(1.55 + j * 0.55, height + 4.6, w / 2 - 0.55),
          0.179,
        )
    } else if (id === 'cape' || id === 'sydney') {
      const roof = id === 'cape' ? 0x726a63 : i % 2 ? 0x984c35 : 0x607169
      for (const d of [-1, 1]) {
        box(roof, 5.9, height + 1.07, d * w * 0.25, 12.8, 0.19, w * 0.54, d * 0.31)
        b.quad(
          wall,
          point(-0.1, height + 0.4, 0),
          point(-0.1, height + 2.06, 0),
          point(-0.1, height + 0.45, (d * w) / 2),
          point(-0.1, height + 0.4, (d * w) / 2),
        )
      }
      if (id === 'cape') {
        for (let j = 0; j < 3; j++) box(wall, 0, height + 0.69 + j * 0.48, 0, 0.39, 0.52, 3.9 - j * 0.83)
        box(trim, -0.06, height + 1.88, 0, 0.52, 0.18, 2.45)
      }
    } else if (id === 'shanghai') {
      if (deco) {
        // Stepped parapets and fluted stone piers along the Bund.
        for (let k = 0; k < 3; k++) {
          const width = w * (0.82 - 0.22 * k)
          box(wall, 5.56, height + 1.05 + k, 0, 11.4, 1.1, width)
          box(0xffce87, 5.56, height + 1.58 + k, 0, 11.6, 0.14, width + 0.18)
        }
        for (let k = 0; k <= n; k++) {
          const z = ((k - n / 2) * (w - 0.5)) / n
          box(0xd4b99a, -0.17, height / 2 + 2.36, z, 0.42, height - 3.8, 0.44)
          box(0xffbe5a, -0.39, height / 2 + 2.36, z, 0.04, height - 4.2, 0.095)
        }
      } else {
        for (const d of [-1, 1]) {
          box(0x343544, 5.5, height + 1.16, (d * w) / 4, 12.34, 0.23, w * 0.55, d * 0.32)
          box(0x372c32, -0.58, height + 1.36, (d * w) / 4, 0.23, 0.25, w * 0.58, d * 0.32)
        }
      }
      box(0x34222a, -0.62, 3.46, 0, 1.42, 0.16, w)
      box(0xe3a251, -1.34, 3.45, 0, 0.05, 0.08, w)
      const lights = b.c.length
      for (const d of [-1, 1]) {
        const z = d * w * 0.29
        b.ball(0xff301e, ...point(-1.12, 2.93, z), 0.31, 0.36, 0.31)
        box(0xffbd39, -1.12, 2.93, z, 0.18, 0.8, 0.18)
        box(0xff5522, -1.12, 2.42, z, 0.05, 0.24, 0.05)
      }
      for (let j = lights; j < b.c.length; j++) b.c[j] *= 4
    } else if (id === 'rio') {
      box(0x9b492f, 3, height + 0.82, 0, 6.46, 0.21, w)
      b.rod(0x48718d, point(2, height + 0.93, -1), point(2, height + 2.53, -1), 1.02)
      b.rod(0x224253, point(2, height + 2.51, -1), point(2, height + 2.68, -1), 1.11)
      for (let k = 0; k < 3; k++)
        box(walls[(i + k + 1) % walls.length], 10 + k * 4, height / 2 + 1.5 * k, 0, 6, height + 3 * k, w)
    } else {
      box(0x665f58, 3, height + 0.92, -1, 2.46, 1.58, 3.15)
      box(0x423b35, 3, height + 1.76, -1, 2.58, 0.14, 3.25)
    }
    if (id === 'tokyo') {
      const neon = [0xf0484e, 0x38dae9, 0xff6daa, 0x3e58db][i % 4]
      box(neon, -0.42, 3.59, 0, 0.28, 0.19, w)
      for (let k = 0; k < 4; k++) {
        const z = w / 2 - 1.1,
          y = 5.42 + k * 1.42
        box(neon, -1.04, y, z, 1.98, 1.44, 0.24)
        panel(0xffffff, -1.04, y, z + 0.145, 1.92, 1.34, ((i + k) % 4) * 256, 768 + k * 64, 256, 64, true)
      }
    }
    box(trim, -0.05, 4.52, 0, 0.38, 0.21, w)
    box(shop, -0.04, 1.43, 0, 0.29, 6.02, w - 0.03)
    for (let j = 0; j < n; j++) {
      const z = (j + 0.5) * spacing - w / 2,
        door = j === n - 2
      const sill = road(at - z) - base + (door ? 0.06 : 0.6)
      const k = door ? 7 : (i + (j % 2)) % 7
      panel(
        0xffffff,
        -0.205,
        (sill + 3.41) / 2,
        z,
        spacing - 0.31,
        3.41 - sill,
        1024 + (k % 4) * 256,
        384 + Math.floor(k / 4) * 320,
        256,
        320,
      )
      box(shop, -0.182, 1.62, z - spacing / 2 + 0.13, 0.24, 5.86, 0.24)
      if (!door) box(shop, -0.211, sill - 0.05, z, 0.21, 0.105, spacing - 0.29)
    }
    box(shop, -0.19, 1.62, w / 2 - 0.12, 0.25, 5.86, 0.24)
    const label = (k: number, z: number, width: number) => {
      box(metal, -0.26, 3.96, z, 0.17, 0.855, width + 0.1)
      panel(0xffffff, -0.36, 3.96, z, width, 0.78, (k % 4) * 256, 768 + Math.floor(k / 4) * 64, 256, 64)
    }
    const count = style === 1 || style === 4 ? 1 : 2
    const size = w / count
    for (let j = 0; j < count; j++) {
      const z = (j + 0.5) * size - w / 2
      label((i + j * 7) % 16, z, Math.min(5.3, size * 0.79))
      if (
        style === 2 ||
        style === 4 ||
        id === 'tokyo' ||
        id === 'sydney' ||
        id === 'london' ||
        id === 'cape' ||
        id === 'shanghai'
      )
        continue
      const steps = Math.floor(size / 0.203),
        stride = (size - 0.55) / steps
      for (let k = 0; k < steps; k++) {
        const dz = z + (k + 0.5 - steps / 2) * stride
        const c = k % 2 ? (this.comic ? comicStripes : stripes)[i % stripes.length] : 0xe9decb
        const edge = (x: number, y: number, d: number) => point(x, y, dz + (d * stride) / 2)
        b.quad(c, edge(-0.23, 3.49, -1), edge(-1.68, 2.89, -1), edge(-1.68, 2.89, 1), edge(-0.23, 3.49, 1))
        b.quad(c, edge(-1.68, 2.89, -1), edge(-1.68, 2.67, -1), edge(-1.68, 2.67, 1), edge(-1.68, 2.89, 1))
      }
      for (const d of [-1, 1]) {
        const offset = z + (d * (size - 0.58)) / 2
        b.rod(metal, point(-0.18, 2.65, offset), point(-1.67, 2.87, offset), 0.032)
      }
    }
    if (corner) {
      box(shop, 6.5, 1.7, w / 2, 13, 5.52, 0.14)
      box(trim, 6.5, 4.52, w / 2 + 0.05, 13, 0.21, 0.26)
      for (let j = 0; j < 5; j++) {
        const x = 1.34 + j * 2.53
        panel(0xffffff, x, 2.38, w / 2 + 0.082, 2.24, 2.3, 1024 + (j % 4) * 256, 704, 256, 320, true)
        box(shop, x - 1.22, 1.88, w / 2 + 0.081, 0.24, 5.1, 0.23)
      }
      // A low camera or a wide phone can see beyond the corner building.
      // Continue the row down the cross street using the same atlas.
      for (let row = 0; row < 3; row++) {
        const x = 19.2 + 12 * row,
          z = w / 2,
          levels = 3 + ((i + row) % 3)
        const h = 4.6 + levels * 3.15,
          c = walls[(i + 2 * row + 3) % walls.length]
        box(c, x, h / 2 - 1, z - 6, 12, h + 2, 12)
        box(trim, x, h, z - 5.89, 12, 0.22, 12.31)
        box(shopsides[(i + row) % shopsides.length], x, 1.91, z, 12, 5.33, 0.16)
        for (let j = -2; j <= 2; j++) {
          panel(0xffffff, x + j * 2.4, 2.48, z + 0.111, 2.14, 2.55, 1024 + ((j + 2) % 4) * 256, 384, 256, 320, true)
        }
        for (let f = 0; f < levels; f++) {
          const y = 6.175 + f * 3.15
          panel(c, x, y, z + 0.027, 12, 3.15, 0, row * 256, 1024, 256, true)
          for (let j = -2; j <= 2; j++) {
            panel(0xffffff, x + j * 2.4, y, z + 0.062, 1.26, 1.88, 1024 + (j + 2) * 128, (f % 2) * 192, 128, 192, true)
          }
        }
      }
    }
    for (let f = 0; f < floors; f++) {
      const y = 6.175 + f * 3.15
      panel(wall, -0.013, y, 0, w - 0.014, 3.15, 0, tile * 256, 1024, 256)
      if (style === 1 || style === 3) box(style === 1 ? trim : wall, -0.055, y + 1.5, 0, 0.182, 0.085, w)
      for (let j = 0; j < n; j++) {
        const z = (j + 0.5) * spacing - w / 2
        const bay = (id === 'london' || id === 'sf') && style === 1 && (j === 0 || j === n - 1)
        const k = Math.floor(r() * 16),
          inset = bay ? -0.615 : -0.036,
          width = bay ? 1.72 : id === 'tokyo' ? spacing - 0.23 : deco ? spacing - 0.89 : id === 'paris' ? 1.43 : 1.08
        if (bay) {
          box(wall, -0.31, y, z, 0.655, 3.15, 2.14)
          box(trim, -0.328, y + 1.461, z, 0.831, 0.16, 2.21)
          box(0x585652, -0.325, y, z + 1.081, 0.45, 1.89, 0.051)
        }
        box(brick ? metal : trim, inset, y, z, 0.092, 2.02, width + 0.15)
        panel(0xffffff, inset - 0.058, y, z, width, 1.91, 1024 + (k % 8) * 128, Math.floor(k / 8) * 192, 128, 192)
        box(trim, inset - 0.037, y - 1.03, z, 0.256, 0.099, width + 0.296)
        if (style === 0 || style === 3) box(trim, inset - 0.012, y + 1.032, z, 0.191, 0.188, width + 0.27)
        if (r() < (id === 'rio' || id === 'tokyo' ? 0.34 : id === 'sf' ? 0.14 : 0)) {
          box(0xbdb5a8, inset - 0.201, y - 0.741, z, 0.383, 0.454, 0.754)
          box(0x504e48, inset - 0.395, y - 0.74, z, 0.021, 0.339, 0.65)
          for (let l = 0; l < 3; l++) box(0xa09687, inset - 0.408, y - 0.84 + 0.096 * l, z, 0.022, 0.027, 0.65)
        }
      }
      if (corner || f >= 3) {
        panel(wall, 6.6, y, w / 2 + 0.009, 13.2, 3.15, 0, tile * 256, 1024, 256, true)
        for (let j = 0; j < 5; j++) {
          const x = 1.4 + j * 2.57
          panel(0xffffff, x, y, w / 2 + 0.046, 1.191, 1.91, 1024 + j * 128, (f % 2) * 192, 128, 192, true)
          box(trim, x, y - 1.024, w / 2 + 0.049, 1.42, 0.107, 0.21)
        }
      }
      if ((id === 'paris' && (f === 0 || f === floors - 1)) || id === 'sydney' || id === 'rio') {
        const rail = id === 'rio' ? trim : 0x282a2d
        const depth = id === 'sydney' ? 1.83 : 0.99
        box(trim, -depth / 2, y - 1.3, 0, depth + 0.12, 0.17, w)
        box(rail, -depth, y - 0.32, 0, 0.065, 0.084, w)
        for (let k = 0; k < 32; k++) box(rail, -depth, y - 0.79, (k / 32 - 0.5) * w, 0.032, 0.98, 0.038)
        if (id === 'sydney') {
          box(0x455c60, -depth / 2, y + 1.27, 0, depth + 0.41, 0.14, w)
          for (let k = -2; k <= 2; k++)
            box(trim, -depth, y - 0.36, k * w * 0.24, 0.115, 3.23, k === 0 && f === 0 ? 0.13 : 0.105)
        }
      }
      if (id === 'sf' && style === 2) {
        box(metal, -0.598, y - 1.254, 0, 1.261, 0.096, 4.64)
        for (let j = -9; j <= 9; j++) box(metal, -1.18, y - 0.812, j * 0.25, 0.038, 0.99, 0.038)
        box(metal, -1.18, y - 0.324, 0, 0.064, 0.087, 4.62)
        if (f < floors - 1) {
          for (const dx of [-0.31, 0.31]) box(metal, -0.7 + dx, y + 0.29, 0, 0.061, 3.58, 0.067, 0.486)
          for (let l = -4; l <= 4; l++) box(metal, -0.7, y + 0.29 + l * 0.335, l * 0.177, 0.69, 0.047, 0.091)
        }
      }
    }
    if (i % 2) b.rod(0x483f3a, point(-0.158, -1.5, w / 2 - 0.16), point(-0.158, height, w / 2 - 0.16), 0.073)
  }
}
