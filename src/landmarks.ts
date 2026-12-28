import * as T from 'three'
import { Batch, Halos, pi, type Point } from './geometry'
import { course, finish, road, smooth, mix, random } from './run'

function corcovado(b: Batch) {
  const stone = 0xd7d2be,
    light = 0xeee8d7,
    shadow = 0xb6b6ae,
    base = 0x847363
  for (let i = 0; i < 6; i++) b.box(base, 0, -1 + i * 0.39, 0, 9 - i * 0.45, 0.41, 8 - i * 0.45)
  b.box(0x615647, 0, 1.1, 0, 6.2, 3.8, 5.2)
  b.box(0x493e36, 0, 2.99, 0, 6.48, 0.25, 5.52)
  b.box(stone, 0, 3.22, 0, 5.18, 0.27, 4.63)
  // Faceted folds of the long robe, flaring at the hem.
  const rings = [
    [3.36, 2.42, 1.87],
    [5, 2.09, 1.48],
    [10, 1.5, 1.2],
    [13.8, 1.68, 1.14],
    [14.98, 1.43, 1],
  ]
  const pt = (j: number, i: number): Point => {
    const [y, x, z] = rings[j],
      a = (i * pi) / 20
    return [Math.cos(a) * x, y, Math.sin(a) * (z + (i % 2 ? 0.18 : 0))]
  }
  for (let j = 1; j < rings.length; j++)
    for (let i = 0; i < 40; i++) b.quad(i % 2 ? light : stone, pt(j - 1, i), pt(j, i), pt(j, i + 1), pt(j - 1, i + 1))
  b.rod(stone, [0, 14, 0], [0, 16, 0], 0.91, 0.61, 14)
  b.ball(0x989991, 0, 16.09, -0.19, 0.84, 1.11, 0.84)
  b.ball(0xb9b9ae, 0, 15.63, 0.45, 0.51, 0.68, 0.51)
  b.box(shadow, 0, 15.68, 0.947, 0.32, 0.055, 0.093)
  b.ball(stone, 0, 16.02, 0.21, 0.64, 0.94, 0.67, 0.22)
  b.rod(light, [0, 16.32, 0.8], [0, 15.91, 0.93], 0.06, 0.115)
  for (const d of [-1, 1]) {
    b.rod(stone, [d * 0.85, 14, 0], [d * 6.16, 14.47, 0], 1.27, 0.74, 12)
    b.rod(light, [d * 6.1, 14.63, 0], [d * 7.05, 14.66, 0.05], 0.36, 0.28)
    b.ball(stone, d * 7.32, 14.71, 0.08, 0.74, 0.25, 0.34)
    b.rod(light, [d * 7.05, 14.84, 0.23], [d * 7.33, 15.11, 0.23], 0.115, 0.085)
    b.rod(shadow, [d * 1.35, 11.9, 0], [d * 5.96, 13.94, 0], 0.84, 0.31)
    for (let j = 0; j < 3; j++)
      b.rod(0xc0bfaf, [d * 0.86, 13.52 - j * 0.18, 0.8], [d * (4.9 - j * 0.49), 13.39, 0.48], 1 - j * 0.12, 0.09)
    b.rod(0x86877f, [d * 0.09, 16.13, 0.863], [d * 0.36, 16.15, 0.776], 0.055)
    b.rod(0xaaa99e, [d * 0.72, 16.69, 0.16], [d * 0.83, 15.23, 0.29], 0.19)
    for (let j = 0; j < 3; j++) b.rod(light, [d * 0.11, 13.82 - j * 0.32, 1.31], [d * 1.92, 14.37 - j * 0.41, 1.07], 0.048)
    for (let j = 0; j < 4; j++)
      b.rod(
        j % 2 ? stone : light,
        [d * (1.12 + j * 0.13), 11.3 + j * 0.78, 0.59],
        [d * 6.08, 13.94 + j * 0.3, 0.49],
        0.22,
        0.12,
      )
    b.rod(shadow, [d * 0.1, 16.18, 0.84], [d * 0.43, 16.21, 0.68], 0.046)
    b.rod(shadow, [d * 0.68, 16.58, 0.08], [d * 0.72, 15.13, -0.06], 0.24, 0.27)
    b.rod(light, [d * 1.21, 14.73, 0.83], [0, 13.36, 1.2], 0.136)
  }
}

function towerBridge(b: Batch) {
  const blue = 0x267899,
    pale = 0x70b6c4,
    stone = 0xbbafa0,
    roof = 0x505467,
    trim = 0xdad2c0
  b.box(blue, 0, 4.5, 0, 180, 1.07, 8)
  b.box(trim, 0, 5.16, 0, 180, 0.32, 8.1)
  for (const d of [-1, 1]) {
    const x = d * 18
    b.box(stone, x, 1.01, 0, 12, 3.19, 14)
    b.box(0x8f887d, x, 2.7, 0, 11.3, 0.52, 13.1)
    b.box(stone, x, 14.05, 0, 8.55, 22.9, 9.7)
    for (const h of [5.6, 9.8, 14.5, 18.2, 21.8, 25.3]) b.box(trim, x, h, 0, 9, 0.37, 10.27)
    for (let i = -2; i <= 2; i++) {
      for (const y of [7.8, 12.1, 16.4, 20, 23.5]) {
        b.box(0x574e48, x + i * 1.21, y, 4.91, 0.69, 1.9, 0.17)
        b.box(trim, x + i * 1.21, y, 5.03, 0.083, 1.89, 0.14)
      }
    }
    b.rod(roof, [x, 25.45, 0], [x, 31.7, 0], 6.32, 0.48, 4)
    for (const dx of [-3.78, 3.78])
      for (const z of [-4.63, 4.63]) {
        const u = x + dx
        b.rod(trim, [u, 3, z], [u, 28.1, z], 0.96, 0.76, 8)
        b.rod(roof, [u, 28.1, z], [u, 31.46, z], 1.21, 0.04, 8)
        for (const y of [9.85, 18.14, 25.8, 28.1]) b.rod(stone, [u, y, z], [u, y + 0.29, z], 1.08)
        b.rod(0xdbb16d, [u, 31.4, z], [u, 32.5, z], 0.06)
      }
    b.rod(roof, [x, 30, 0], [x, 35, 0], 0.079)
    b.box(0xa43a43, x + 1, 34.4, 0, 2, 1, 0.04)
    for (let i = 0; i < 40; i++) {
      const p = (k: number, h: number): Point => [x + d * (4 + k * 1.66), h + 6.4 + 15 * (1 - k / 40) ** 2, 3.71]
      for (const h of [0, 1.12]) b.rod(h ? blue : pale, p(i, h), p(i + 1, h), 0.24)
      if (i % 2 === 0) b.rod(blue, p(i, 0), [p(i, 0)[0], 5.05, 3.71], 0.076)
    }
  }
  for (const z of [-3, 3]) {
    b.box(stone, 0, 20.4, z, 28.2, 1.98, 1.62)
    for (const y of [19.22, 21.65]) b.box(blue, 0, y, z, 28.3, 0.47, 2.14)
    for (let i = -13; i <= 13; i++) b.box(0x4b5155, i, 20.48, z + 0.83, 0.69, 1.16, 0.12)
  }
  for (let i = -68; i < 68; i++) {
    const x = i * 1.2
    b.rod(pale, [x, 4, 4.08], [x + 1.2, 5, 4.08], 0.079)
    b.rod(pale, [x, 5, 4.08], [x + 1.2, 4, 4.08], 0.079)
  }
}

function opera(b: Batch) {
  for (let i = 0; i < 8; i++) b.box(i % 2 ? 0xbd8b60 : 0xd6a87e, 0, 0.3 + i * 0.54, 0, 78 - i * 1.1, 0.58, 40 - i * 0.78)
  // Folded, double-curved vaults. Each shell has a projecting peak,
  // a swept ridge and a fan of tiled ribs over the glazed end wall.
  function sail(x: number, z: number, dir: number, h: number, w: number, l: number) {
    const start = x + dir * l * 0.44
    const p = (u: number, v: number): Point => [
      start - dir * l * (u * (1 - 0.44 * Math.abs(v) ** 1.55) + 0.18 * v * v),
      4.65 + h * (1 - u * u) * (1 - Math.abs(v) ** 1.64),
      z + v * w * (0.71 + 0.29 * u),
    ]
    for (let i = 0; i < 18; i++) {
      const u = i / 18,
        t = (i + 1) / 18
      for (let j = -16; j < 16; j++) {
        const v = j / 16,
          a = (j + 1) / 16
        const shade = v > 0 ? (j % 2 ? 0xe2dfd1 : 0xeee8d7) : 0xc3c0b6
        b.quad(shade, p(u, v), p(t, v), p(t, a), p(u, a))
        if (!i) {
          const bottom = (v: number): Point => [start - dir * l * 0.22, 4.24, z + v * w * 0.71]
          b.quad(0x474a49, p(0, v), p(0, a), bottom(a), bottom(v))
          b.rod(0xb99d6e, p(0, v), bottom(v), 0.064)
          b.rod(0xfff6df, p(0, v), p(0, a), 0.24)
        }
      }
      b.rod(0xfffce5, p(u, 0), p(t, 0), 0.18)
    }
  }
  for (const [x, z, scale] of [
    [-4, -6, 1.12],
    [7, 6, 0.87],
    [-23, 9, 0.5],
  ]) {
    for (const [dx, dir, h, l] of [
      [-14, -1, 13, 17],
      [-6, -1, 21, 21],
      [3, -1, 26, 23],
      [12, 1, 19, 16],
      [19, 1, 11, 12],
    ]) {
      sail(x + dx * scale, z, dir, h * scale, 8.6 * scale, l * scale)
    }
  }
}

function latticeTower(b: Batch, tokyo: boolean) {
  const levels = tokyo ? [0, 8, 14, 20, 25, 30, 36, 42] : [0, 6, 9, 14, 21, 29, 36, 42]
  const widths = tokyo ? [7, 3.6, 2, 1.36, 0.98, 0.63, 0.47, 0.36] : [8.3, 5.25, 4.4, 2.6, 1.53, 0.86, 0.54, 0.37]
  const metal = tokyo ? 0xff5724 : 0x835737
  for (let j = 1; j < levels.length; j++) {
    const col = tokyo && j % 2 === 0 ? 0xffe5cf : metal
    for (const d of [-1, 1])
      for (const e of [-1, 1]) {
        const p = (t: number, k: number): Point => {
          const r = mix(widths[j - 1], widths[j], t)
          return [d * r * (1 + k * 0.18), mix(levels[j - 1], levels[j], t), e * r]
        }
        for (const k of [-1, 1]) b.rod(col, p(0, k), p(1, k), j > 4 ? 0.09 : 0.19)
        for (let i = 0; i < 7; i++) {
          for (const k of [-1, 1]) b.rod(col, p(i / 7, k), p((i + 1) / 7, -k), 0.07)
        }
      }
    if (j === 2 || j === 4 || j === 7) {
      const w = widths[j] * 2.55 + 1.03
      b.box(metal, 0, levels[j], 0, w, 1.13, w)
      b.box(tokyo ? 0xffd5a6 : 0x392e29, 0, levels[j] + 0.2, 0, w + 0.11, 0.46, w + 0.11)
    }
  }
  if (!tokyo)
    for (const d of [-1, 1])
      for (let i = 0; i < 34; i++) {
        const p = (k: number): Point => [6.52 * Math.cos((pi * k) / 34), 1.37 + 5.94 * Math.sin((pi * k) / 34), d * 5.4]
        b.rod(metal, p(i), p(i + 1), 0.25)
        b.rod(metal, p(i), [p(i)[0], 9, d * 4.4], 0.054)
      }
  for (let j = 0; j < 6; j++) b.rod(j % 2 && tokyo ? 0xfffbee : metal, [0, 42 + j, 0], [0, 43 + j, 0], 0.38 - j * 0.05)
}

function orientalPearl(b: Batch, group: T.Group) {
  const silver = 0xc3c7e5,
    rose = 0xfb366d,
    blue = 0x514779
  const ring = (color: number, y: number, radius: number, h: number) =>
    b.rod(color, [0, y - h / 2, 0], [0, y + h / 2, 0], radius, radius, 32)
  ring(blue, 0.58, 8.8, 1.18)
  ring(0xffbc65, 1.16, 8.94, 0.14)
  // Three inclined buttresses and three shafts around the pearl lift core.
  for (let j = 0; j < 3; j++) {
    const a = (j * 2 * pi) / 3 + pi / 6,
      x = Math.cos(a),
      z = Math.sin(a)
    b.rod(silver, [7.3 * x, 1, 7.3 * z], [x, 10, z], 0.79, 0.63, 12)
    b.ball(rose, 5.84 * x, 3.1, 5.84 * z, 1.2, 1.2, 1.2)
    b.rod(silver, [1.35 * x, 0, 1.35 * z], [1.35 * x, 27, 1.35 * z], 0.54, 0.47, 12)
    b.rod(0x85cfff, [1.86 * x, 0, 1.86 * z], [1.81 * x, 27, 1.81 * z], 0.086)
  }
  ring(blue, 17.9, 0.71, 16.8)
  for (let j = 0; j < 5; j++) {
    const y = 14.76 + j * 1.87
    b.ball(0xe575aa, 0, y, 0, 1.13, 0.88, 1.13)
    ring(0xffca9c, y, 1.19, 0.14)
  }
  b.rod(silver, [0, 27, 0], [0, 36, 0], 0.83, 0.52, 16)
  for (let j = 0; j < 9; j++) {
    const y = 36 + 1.2 * j
    b.rod(j % 2 ? silver : rose, [0, y, 0], [0, y + 1.2, 0], 0.41 - 0.037 * j, 0.373 - 0.037 * j)
  }
  // Glazed facets, lit observation decks and bands of mullions.
  const lights = b.c.length
  const halos = new Halos()
  b.ball(0xff2922, 0, 46.8, 0, 0.16, 0.16, 0.16)
  halos.add(0xff3535, 0, 46.8, 0.21, 1.35)
  for (const [y, r] of [
    [9.6, 3.95],
    [26.5, 3.08],
    [35.1, 1.19],
  ]) {
    halos.add(0xd72350, 0, y, r + 0.15, r * 2.85)
    const p = (a: number, t: number): Point => [
      Math.cos(a) * r * Math.cos(t),
      y + r * Math.sin(t),
      Math.sin(a) * r * Math.cos(t),
    ]
    for (let j = 0; j < 36; j++) {
      const a = (j * pi) / 18,
        u = ((j + 1) * pi) / 18
      for (let k = -7; k < 7; k++) {
        const t = (k * pi) / 14,
          v = ((k + 1) * pi) / 14
        const facet = [0xe7286c, 0xbc155a, 0xd72850, 0xff4072, 0xaa245d][(j + 7 * k + 50) % 5]
        b.quad(facet, p(a, t), p(a, v), p(u, v), p(u, t))
      }
      b.rod(
        0xffb764,
        [r * Math.cos(a), y - r * 0.13, r * Math.sin(a)],
        [r * Math.cos(a), y + r * 0.13, r * Math.sin(a)],
        r * 0.014,
      )
    }
    ring(0x642557, y, r, r * 0.26)
    for (const d of [-1, 1]) {
      ring(0xff9482, y + d * r * 0.14, r * 1.015, r * 0.048)
      ring(0xf65371, y + d * r * 0.46, r * 0.903, r * 0.026)
      ring(0xee8fc1, y + d * r * 0.82, r * 0.59, r * 0.037)
    }
  }
  for (let j = lights; j < b.c.length; j++) b.c[j] *= 1.85
  halos.attach(group)
}

function pudong(b: Batch, rand: () => number) {
  // Offset the office towers from the centre line to frame the Pearl.
  const glass = 0x2d355e,
    edge = 0x92dcff
  for (let i = -21; i <= 21; i++) {
    const x = i * 6.6,
      h = 4 + rand() ** 2 * (Math.abs(i) < 2 ? 4 : 23)
    const light = [0xffac72, 0x98cdec, 0xffcaab, 0xbba3ff][Math.abs(i) % 4]
    b.box(i % 2 ? glass : 0x4b4060, x, h / 2, -34, 6.46, h, 9)
    b.box(light, x, h, -34, 6.46, 0.19, 9.12)
    for (let y = 1; y < h - 0.5; y += 0.98) {
      for (let j = -2; j < 3; j++) if (rand() < 0.44) b.box(light, x + j * 1.21, y, -29.47, 0.84, 0.34, 0.08)
    }
  }
  b.box(glass, 0, 1.21, -9, 285, 2.41, 17)
  b.box(0xffae64, 0, 2.4, -0.42, 285, 0.18, 0.22)
  // Curved glass envelope formed by offset floor plates.
  for (let j = 0; j < 48; j++) {
    const a = j * 0.028
    const x = 24 + Math.sin(a * 3) * 0.69,
      y = j * 0.95,
      w = 6.1 - j * 0.055
    b.box(j > 44 ? edge : 0x3f5982, x, y, -16, w, 1, w, 0, a)
    b.box(j % 6 ? 0x6995bb : edge, x, y + 0.36, -16, w + 0.05, 0.112, w + 0.05, 0, a)
    for (const side of [0, 1]) {
      const angle = a - (side * pi) / 2
      for (let k = -2; k <= 2; k++) {
        const u = k * w * 0.17,
          v = w * 0.505
        const col = (k + j) % 7 === 0 ? 0xffdaa7 : k === 2 ? 0x8ee3ff : 0x496898
        b.box(
          col,
          x + u * Math.cos(angle) + v * Math.sin(angle),
          y,
          -16 + v * Math.cos(angle) - u * Math.sin(angle),
          w * 0.116,
          0.57,
          0.06,
          0,
          angle,
        )
      }
    }
  }
  // The tapering profile and open trapezoid of the neighbouring tower.
  b.box(glass, 15, 15, -12, 5.8, 30, 4.7)
  for (let i = 1; i < 30; i++) {
    b.box(i % 5 ? 0x5778aa : edge, 15, i, -9.61, 5.78, 0.11, 0.15)
    for (let k = -3; k <= 3; k++)
      if ((i * 3 + k * 5) % 9 < 2) b.box(0x91adeb, 15 + k * 0.75, i + 0.46, -9.61, 0.48, 0.4, 0.15)
  }
  for (const d of [-1, 1]) {
    b.box(glass, 15 + 2.6 * d, 32.4, -12, 0.69, 5.15, 4.7, 0, 0, -0.11 * d)
    b.box(edge, 15 + 2.6 * d, 32.4, -9.6, 0.16, 5.15, 0.21, 0, 0, -0.11 * d)
  }
  b.box(edge, 15, 35, -12, 6.46, 0.57, 4.85)
  b.box(edge, 15, 30, -12, 5.85, 0.25, 4.85)
  b.box(0x273559, 0, -0.14, -10, 310, 0.26, 132)
  // Broken columns of city light on the river.
  for (let j = 0; j < 1400; j++) {
    const x = rand() * 152 - 76,
      z = rand() * 54
    const light = Math.abs(x) < 3.7 ? 0xea4778 : Math.abs(x - 19) < 7 ? 0x77acdd : 0xd08970
    b.box(j % 3 ? 0x506087 : light, x, 0.032, z, 0.25 + rand() * 1.92, 0.026, 0.06 + rand() * 0.15)
  }
}

function ferry(b: Batch) {
  b.box(0x152f3b, 0, 0.48, 0, 11.2, 1.01, 3)
  for (const d of [-1, 1]) b.rod(0x152f3b, [d * 5.6, 0.52, 0], [d * 6.91, 0.84, 0], 0.85, 0.2)
  for (const h of [1.49, 2.69]) {
    b.box(0xf7e4c4, 0, h, 0, 9, 1.28, 2.7)
    b.box(0x244454, 0, h, 0, 9.06, 0.76, 2.76)
    b.box(0xddac54, 0, h + 0.65, 0, 9.77, 0.21, 3.06)
    for (let i = -4; i < 5; i++) b.box(0xf7e4c4, i, h, 0, 0.09, 1.2, 2.83)
  }
}

export function skyline() {
  const city = course.id,
    group = new T.Group(),
    b = new Batch()
  const statue = city === 'rio'
  if (city === 'sf' || city === 'cape') return { group, update: () => {} }
  if (statue) corcovado(b)
  if (city === 'london') towerBridge(b)
  if (city === 'sydney') opera(b)
  if (city === 'shanghai') orientalPearl(b, group)
  if (city === 'paris' || city === 'tokyo') latticeTower(b, city === 'tokyo')
  const subject = b.mesh(false, false)
  // Separate the far skyline from street fog, retaining a readable outline.
  const mat = new T.MeshLambertMaterial({ side: T.DoubleSide, vertexColors: true, fog: false })
  const haze = new T.Color(
    city === 'shanghai'
      ? 0x726996
      : city === 'london'
        ? 0xc5cdd3
        : city === 'tokyo'
          ? 0x55526b
          : city === 'paris'
            ? 0xe1af9a
            : 0xbad2db,
  )
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.hazeColor = { value: haze }
    shader.fragmentShader =
      'uniform vec3 hazeColor;\n' +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
      outgoingLight += diffuseColor.rgb * 0.36;
      float fog = smoothstep(64.,213.,length(vViewPosition));
      outgoingLight = mix(outgoingLight,hazeColor,fog*0.78);
      #include <opaque_fragment>
    `,
      )
  }
  subject.material = mat
  subject.rotation.y = statue ? -0.49 : city === 'sydney' ? -0.39 : 0.14
  group.add(subject)
  if (statue) {
    group.position.set(15.6, -0.4, -24)
    return {
      group,
      update: (s: number) => {
        group.visible = s < 29
      },
    }
  }
  const water = city === 'sydney' || city === 'london' || city === 'shanghai'
  const land = new Batch()
  const rand = random(998)
  if (city === 'shanghai') {
    pudong(land, rand)
  } else if (water) {
    for (let i = -21; i <= 21; i++) {
      const x = i * 6.6
      const h = 3 + Math.pow(rand(), 2) * (city === 'london' ? 15 : 9)
      land.box(city === 'london' ? 0x96837e : 0xc9bfb2, x, h / 2, -44, 6.48, h, 9)
      for (let j = 1; j < h; j += 1.65) land.box(0x525967, x, j, -39.44, 5.63, 0.78, 0.15)
    }
    for (let i = 0; i < 940; i++) {
      const x = rand() * 174 - 87,
        z = rand() * 94 - 42
      land.box(i % 2 ? 0x91b4be : 0xf5f6e6, x, 0.034, z, 0.32 + rand() * 2, 0.028, 0.055)
    }
    land.box(city === 'sydney' ? 0x298198 : 0x687e85, 0, -0.14, -10, 310, 0.26, 132)
  } else {
    for (let i = -10; i <= 10; i++) {
      const h = 3 + rand() * (city === 'paris' ? 4 : 14)
      land.box(city === 'paris' ? 0xbdad93 : 0x494e68, i * 9, h / 2, -24, 9, h, 15)
      if (city === 'tokyo')
        for (let j = 1; j < h; j += 1.3)
          for (let k = -2; k < 3; k++)
            if (rand() < 0.65) land.box(j % 2 > 1 ? 0xffc27b : 0xbadefa, i * 9 + k * 1.5, j, -16.4, 1, 0.6, 0.22)
    }
    land.box(city === 'paris' ? 0x5f7847 : 0x40394a, 0, -0.2, 0, 210, 0.4, 115)
  }
  const floor = land.mesh(false, false)
  floor.material = mat
  group.add(floor)
  const ship = new Batch()
  if (water) ferry(ship)
  const boat = ship.mesh(false, false)
  if (water) {
    boat.material = mat
    group.add(boat)
  }
  return {
    group,
    update(s: number, time: number) {
      const remain = finish - s
      const approach = smooth(1 - remain / 208)
      const dist = Math.min(164, remain + 96)
      const y = mix(road(s) - dist * 0.093, road(finish + 18) - 1.22, approach)
      group.position.set(0, y, -s - dist)
      group.scale.setScalar(mix(city === 'london' ? 0.58 : city === 'sydney' ? 0.67 : 0.84, 1, approach))
      boat.position.set(23 * Math.sin(time * 0.135), 0, 24)
    },
  }
}
