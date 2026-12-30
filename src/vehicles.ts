import * as T from 'three'
import { Batch, pi, type Point } from './geometry'
import { course, mix, random, type Kind } from './run'

const enamels = [0xddd9d1, 0x813d38, 0x4d6277, 0x302e33, 0xbda574, 0xc8b79e, 0x435d56, 0x916149, 0x5f3840, 0x9c9c99]
const comicPaint = [0xfff4cf, 0xe75040, 0x308bd2, 0x344375, 0xffb213, 0xff7828, 0x24b59f, 0xffb816, 0xbc3157, 0x59bace]
const rubber = 0x1b1a1c,
  seal = 0x282527,
  glass = 0x15171c,
  alloy = 0xb9b7b1,
  chrome = 0xdedbd2
const red = 0xb5101f,
  amber = 0xdb832e

// One material for the entire vehicle. The clear coat is strongest on the windows
// and almost absent on tyres. A reflected sky strip narrows between the facades.
const finish = new T.MeshPhongMaterial({ vertexColors: true, side: T.DoubleSide, specular: 0x464340, shininess: 80 })
finish.shadowSide = T.BackSide
finish.onBeforeCompile = (shader) => {
  const varyings = 'varying float coat; varying vec3 panel;\n'
  shader.vertexShader =
    'attribute float gloss; attribute vec2 axle; ' +
    varyings +
    shader.vertexShader
      .replace('#include <color_vertex>', '#include <color_vertex>\ncoat = gloss; panel = position;')
      .replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      // Only the spokes rotate. Distance along the vehicle's own heading
      // keeps them in step with traffic, including slow motion and retries.
      if (axle.x > 0.0) {
        float roll = dot(modelMatrix[3].xz, normalize(modelMatrix[2].xz)) / axle.x;
        float c = cos(roll), s = sin(roll);
        transformed.yz = axle + mat2(c, s, -s, c) * (transformed.yz - axle);
      }
    `,
      )
  shader.fragmentShader =
    varyings +
    shader.fragmentShader
      .replace(
        '#include <lights_phong_fragment>',
        `
      #include <lights_phong_fragment>
      material.specularStrength = coat;
    `,
      )
      .replace(
        '#include <envmap_fragment>',
        `
      vec3 mirror = reflect(-geometryViewDir, normal);
      vec3 ray = transformDirectionByInverseViewMatrix(mirror, viewMatrix);
      // Intersect the reflected ray with two approximate rows of shops.
      // Basing the repeats on world coordinates keeps them still as the car moves.
      vec3 pos = cameraPosition - (vec4(vViewPosition, 0.0) * viewMatrix).xyz;
      float depth = max(0.5, 11.5 - sign(ray.x) * pos.x) / max(abs(ray.x), 0.045);
      vec2 facade = vec2(pos.z, panel.y) + depth * vec2(ray.z, ray.y - ray.z * 0.18);
      float block = fract(floor(facade.x / 12.0) * 0.614);
      float distant = smoothstep(15.0, 46.0, depth);
      float sky = smoothstep(8.0, 12.0, facade.y - mix(block, 0.5, distant) * 8.0);
      vec2 frame = smoothstep(vec2(0.2), vec2(0.35), abs(fract(facade / vec2(3.0, 3.4)) - 0.5));
      float window = (1.0 - frame.x) * (1.0 - frame.y);
      vec3 buildings = mix(vec3(0.11,0.09,0.08) * (0.54 + block), vec3(0.23,0.26,0.29), window);
      buildings = mix(buildings, vec3(0.12), distant);
      vec3 street = mix(vec3(0.044), buildings, smoothstep(0.0, 2.0, facade.y));
      vec3 reflected = mix(street, mix(vec3(1.0,0.9,0.78), vec3(0.38,0.51,0.72), saturate(ray.y)), sky);
      float rim = 1.0 - saturate(dot(normal, geometryViewDir));
      float fresnel = 0.067 + 0.59 * rim * rim * rim;
      if (coat > 0.9) {
        // Dark seats visible through the tint just below the highlights.
        float seat = max(abs(abs(panel.x) - 0.41), panel.y - 0.925);
        fresnel *= (0.48 + 0.28 * smoothstep(0.94, 1.4, panel.y)) * mix(0.64, 1.0, smoothstep(0.088, 0.164, seat));
      }
      outgoingLight += coat * fresnel * reflected;
      #if NUM_DIR_LIGHTS > 0
        float sun = saturate(dot(mirror, directLight.direction));
        outgoingLight += directLight.color * coat * 0.127 * pow(sun, 23.0);
      #endif
    `,
      )
}

// Connected strips give the bonnet, window glass, fenders and roof a continuous
// curve. Separate strips make crisp folds without separate draw calls.
class Body extends Batch {
  detail: boolean
  coating: number[] = []
  spokes: { first: number; end: number; radius: number; z: number }[] = []
  constructor(detail: boolean) {
    super()
    this.detail = detail
  }
  surface(color: number, rows: Point[][], gloss = 0.55, reverse = false) {
    const c = new T.Color(color)
    const width = rows[0].length
    for (let i = 0; i < rows.length; i++) {
      for (let j = 0; j < width; j++) {
        const k = this.p.length / 3
        this.p.push(...rows[i][j])
        this.n.push(0, 0, 0)
        this.c.push(c.r, c.g, c.b)
        this.coating[k] = gloss
        if (i && j) {
          if (reverse) this.i.push(k - width - 1, k, k - width, k - width - 1, k - 1, k)
          else this.i.push(k - width - 1, k - width, k, k - width - 1, k, k - 1)
        }
      }
    }
  }
  model(comic: boolean) {
    const shell = this.mesh()
    const { geometry } = shell
    geometry.computeVertexNormals()
    if (comic) return shell
    const gloss = Array.from({ length: this.p.length / 3 }, (_, i) => this.coating[i] ?? 0.12)
    geometry.setAttribute('gloss', new T.Float32BufferAttribute(gloss, 1))
    const axle = new T.BufferAttribute(new Float32Array(gloss.length * 2), 2)
    for (const { first, end, radius, z } of this.spokes) {
      for (let i = first; i < end; i++) axle.setXY(i, radius, z)
    }
    geometry.setAttribute('axle', axle)
    const model = new T.Mesh(geometry, finish)
    model.castShadow = model.receiveShadow = true
    return model
  }
}

function wheel(b: Body, x: number, z: number, r: number, sport = false) {
  const side = Math.sign(x)
  const segments = b.detail ? 20 : 10
  function ring(color: number, gloss: number, profile: number[][]) {
    b.surface(
      color,
      profile.map(([inset, radius]) =>
        Array.from({ length: segments + 1 }, (_, i): Point => {
          const a = (i / segments) * 2 * pi
          return [x - side * r * inset, r + Math.sin(a) * radius * r, z + Math.cos(a) * radius * r]
        }),
      ),
      gloss,
      side < 0,
    )
  }
  if (!b.detail) {
    ring(rubber, 0.02, [
      [0.62, 1],
      [0, 1],
      [0, 0.55],
    ])
    ring(0x908c85, 0.2, [
      [0, 0.55],
      [0, 0],
    ])
    return
  }
  ring(rubber, 0.026, [
    [0.7, 0],
    [0.68, 0.93],
    [0.58, 1],
    [0.12, 1],
    [0.035, 0.94],
    [0, 0.81],
    [0.04, 0.62],
  ])
  ring(0x827d77, 0.62, [
    [0.04, 0.63],
    [0, 0.6],
    [0, 0.55],
    [0.095, 0.5],
  ])
  ring(0x353336, 0.08, [
    [0.095, 0.5],
    [0.095, 0],
  ])
  ring(alloy, 0.65, [
    [0.08, 0.28],
    [-0.02, 0.21],
    [-0.026, 0],
  ])
  const spokes = sport ? 5 : 8
  const first = b.p.length / 3
  for (let i = 0; i < spokes; i++) {
    const a = (2 * pi * i) / spokes
    function spoke(d: number, offset: number): Point {
      return [x - side * 0.04 * r, r + r * d * Math.sin(a + offset), z + r * d * Math.cos(a + offset)]
    }
    const spread = sport ? 0.16 : 0.235
    b.quad(0xaaa79f, spoke(0.24, -0.29), spoke(0.55, -spread), spoke(0.55, spread), spoke(0.24, 0.29))
  }
  b.spokes.push({ first, end: b.p.length / 3, radius: r, z })
}

function shape(kind: Kind, paint: number, comic: boolean) {
  const van = kind === 'van',
    coupe = kind === 'coupe',
    cab = kind === 'taxi'
  const id = course.id
  const blackCab = cab && id === 'london'
  const compact = kind === 'sedan' && (id === 'tokyo' || id === 'paris' || id === 'rio')
  const estate = blackCab || compact || (cab && id === 'shanghai') || (kind === 'sedan' && (paint === 2 || paint === 9))
  const pickup =
    van && (id === 'sydney' || (id === 'cape' && paint % 2 === 0) || (id === 'sf' && (paint === 5 || paint === 7)))
  const delivery = van && !pickup && id !== 'cape' && id !== 'rio' && (paint === 0 || paint === 4)
  const panel = van && !pickup && !delivery
  const taxi = {
    sf: comic ? 0xffb700 : 0xc59949,
    london: 0x15151b,
    tokyo: 0x117957,
    paris: 0x27262a,
    sydney: 0xf0f3e9,
    cape: 0xf2efde,
    rio: 0xf3b51e,
    shanghai: 0x1fc4b1,
  }
  const color =
    id === 'shanghai'
      ? [0xd1e1ec, 0xa93039, 0xe0dce5, 0x354667, 0xbac6cb, 0x182035, 0xa4c6c5, 0xe5e0d5, 0x252235, 0x89a5b7]
      : id === 'tokyo' || id === 'london' || id === 'paris'
        ? [0xebece8, 0x852831, 0x254265, 0x1d2023, 0xd0c9ba, 0x233531, 0x364857, 0x8a867e, 0x262631, 0xc9cdcf]
        : enamels
  const enamel = delivery || (van && (id === 'cape' || id === 'rio')) ? 0xe1ded4 : color[paint]
  const c = cab ? taxi[id] : comic ? comicPaint[(paint + (coupe ? 3 : 0)) % comicPaint.length] : enamel
  const a = van ? 0.987 : compact && id === 'tokyo' ? 0.841 : coupe ? 0.918 : 0.895
  const l = van ? 2.39 : compact ? 1.96 : 2.11
  const r = van ? 0.366 : 0.327
  const h = panel ? 2.055 : delivery ? 1.95 : pickup ? 1.74 : coupe ? 1.24 : blackCab ? 1.64 : cab ? 1.485 : 1.43
  const belt = van ? 1.013 : coupe ? 0.805 : 0.882
  const front = blackCab ? -1.29 : compact ? -1.38 : delivery ? -2.32 : panel ? -1.95 : pickup ? -1.03 : -1.09
  const topF = blackCab
    ? -1.07
    : compact
      ? id === 'tokyo'
        ? -1.17
        : -0.76
      : delivery
        ? -2.02
        : panel
          ? -1.57
          : pickup
            ? -0.57
            : coupe
              ? -0.367
              : -0.493
  const rear = compact ? 1.89 : panel ? 2.35 : delivery ? -0.768 : pickup ? 0.317 : estate ? 2.03 : coupe ? 1.76 : 1.474
  const topB = compact
    ? id === 'tokyo'
      ? 1.76
      : 1.48
    : panel
      ? 2.25
      : delivery
        ? -0.831
        : pickup
          ? 0.208
          : estate
            ? 1.78
            : coupe
              ? 0.648
              : 0.953
  const e = a - 0.049,
    top = a - (van ? 0.103 : 0.164)
  return { a, l, r, h, belt, c, front, topF, rear, topB, e, top, cab, coupe, van, pickup, estate, delivery, panel }
}
type Shape = ReturnType<typeof shape>

function fenders(b: Body, car: Shape) {
  const { a, l, r, c, belt, coupe, van, pickup } = car
  const axle = l - (van ? 0.774 : 0.731)
  const zs = [-l, -l + 0.063, -l + 0.165]
  for (const z of [-axle, axle]) {
    const steps = b.detail ? 10 : 4
    for (let i = 0; i <= steps; i++) zs.push(z - (r + 0.054) * Math.cos((pi * i) / steps))
  }
  zs.push(l - 0.165, l - 0.063, l)
  const edge = (z: number) => Math.max(0, 1 - (l - Math.abs(z)) / 0.165) ** 2
  const height = (z: number) => belt - 0.041 * edge(z) - Math.max(0, -z - 1.1) * (coupe ? 0.116 : 0.044)
  b.box(rubber, 0, 0.395, 0, a * 1.47, 0.34, 2 * l - 0.15)
  for (const s of [-1, 1]) {
    for (const z of [-axle, axle]) wheel(b, s * (a - 0.019), z, r, coupe)
    const arch = zs.map((z): Point[] => {
      const dz = Math.abs(Math.abs(z) - axle)
      const over = dz < r + 0.053
      const y = over ? r + Math.sqrt((r + 0.054) ** 2 - dz ** 2) : 0.222 + 0.096 * edge(z)
      const x = s * (a - 0.077 * edge(z))
      const top = height(z)
      return [
        [s * (a - 0.215), y, z],
        [x + s * (over ? 0.016 : -0.055), y, z],
        [x + s * (over ? 0.024 : -0.029), y + 0.031, z],
        [x, mix(y, top, 0.58), z],
        [x - s * 0.009, top - 0.046, z],
        [x - s * 0.028, top, z],
        [x - s * 0.084, top + 0.017, z],
      ]
    })
    b.surface(
      0x282628,
      arch.map((row) => row.slice(0, 2)),
      0.04,
    )
    b.surface(
      c,
      arch.map((row) => row.slice(1)),
      0.59,
      s < 0,
    )
    b.box(seal, s * (a - 0.008), 0.267, 0, 0.03, 0.048, 2 * (axle - r - 0.064))
    if (!b.detail) continue
    b.box(coupe ? c : seal, s * a, 0.493, 0, 0.014, 0.042, 2 * (axle - r - 0.096))
    b.box(chrome, s * (a + 0.009), 0.511, 0, 0.011, 0.009, 2 * (axle - r - 0.096))
    for (const z of van ? [] : coupe ? [-0.939, 0.429] : [-0.939, 0.236, 0.953]) {
      b.box(0x373233, s * (a - 0.005), belt - 0.251, z, 0.013, 0.425, 0.009)
    }
  }
  // The pickup bed has its own floor and rails.
  const hood = pickup ? [...zs.filter((z) => z < 0), 0.33] : zs
  b.surface(
    c,
    hood.map((z) => {
      const x = a - 0.084 - 0.077 * edge(z),
        y = height(z)
      return [
        [-x, y + 0.017, z],
        [-x * 0.76, y + 0.036, z],
        [0, y + 0.044, z],
        [x * 0.76, y + 0.036, z],
        [x, y + 0.017, z],
      ]
    }),
    0.64,
    true,
  )
}

function cabin(b: Body, car: Shape) {
  const { c, e, belt, h, l, front, topF, rear, topB, top, panel, estate, coupe, van, delivery, pickup } = car
  const base = belt + 0.016,
    peak = h - 0.07
  const span = topB - topF
  const roof = (z: number, inset: number, drop: number): Point[] => {
    const x = top - inset,
      y = peak - drop
    return [
      [-x, y, z],
      [-x + 0.051, y + 0.051, z],
      [0, y + 0.07, z],
      [x - 0.051, y + 0.051, z],
      [x, y, z],
    ]
  }
  b.surface(
    car.cab && course.id === 'shanghai' ? 0xeefbff : c,
    [
      roof(topF - 0.017, 0.012, 0.03),
      roof(topF + 0.063, 0, 0.007),
      roof(topF + span * 0.51, 0, 0),
      roof(topB - 0.058, 0, 0.007),
      roof(topB + 0.017, 0.012, 0.03),
    ],
    0.63,
    true,
  )
  for (const s of [-1, 1]) {
    const bottom = s < 0 ? front : rear,
      up = s < 0 ? topF : topB
    const back = s > 0 && panel
    const pane = (v: number): Point[] => {
      const x = mix(e, top, v),
        y = mix(base, peak, v)
      const z = mix(bottom, up, v)
      const bow = s * (0.031 + v * (1 - v) * 0.086)
      return [
        [-x, y, z],
        [-x * 0.79, y, z + bow * 0.53],
        [0, y, z + bow],
        [x * 0.79, y, z + bow * 0.53],
        [x, y, z],
      ]
    }
    b.surface(back ? c : glass, [pane(0), pane(0.5), pane(1)], back ? 0.45 : 1, s < 0)
    b.surface(c, [pane(1), roof(up + s * 0.017, 0.012, 0.03)], 0.52, s < 0)
    if (back) {
      // Extend the rear doors down over the valance so sunlight cannot
      // pass through the gap between the window sill and the bumper.
      b.box(c, 0, 0.941, l - 0.063, 2 * e, 0.26, 0.091)
      if (b.detail)
        for (let i = -2; i <= 2; i++)
          b.box(c, 0.209 * i, h - Math.abs(i) * 0.005, (topF + topB) / 2, 0.019, 0.015, span - 0.263)
      for (const side of [-1, 1]) {
        b.box(seal, side * 0.442, 1.551, 2.366, 0.84, 0.751, 0.03, -0.106)
        const x = side * 0.442
        b.surface(
          glass,
          [
            [
              [x - 0.391, 1.201, 2.432],
              [x + 0.391, 1.201, 2.432],
            ],
            [
              [x - 0.391, 1.897, 2.358],
              [x + 0.391, 1.897, 2.358],
            ],
          ],
          1,
        )
        b.box(alloy, side * 0.173, 1.083, 2.41, 0.152, 0.034, 0.046)
      }
      b.box(seal, 0, 1.48, 2.383, 0.014, 1.03, 0.028, -0.106)
    }
    const pillar = panel ? -0.588 : delivery ? rear - 0.085 : pickup ? 0.094 : coupe ? 0.408 : 0.232
    const side = (z: number, y: number, offset = 0): Point => [s * (mix(e, top, y) + offset), mix(base, peak, y), z]
    const sidePane = (color: number, lo: number, hi: number, end: number, high: number) => {
      b.surface(
        color,
        [
          [side(lo, 0), side(hi, 1)],
          [side(end, 0), side(high, 1)],
        ],
        color === glass ? 1 : 0.53,
        s < 0,
      )
    }
    sidePane(c, front, topF, front + 0.092, topF + 0.073)
    sidePane(glass, front + 0.092, topF + 0.073, pillar, pillar)
    if (!delivery && !pickup) {
      if (panel) sidePane(c, pillar, pillar, rear, topB)
      else {
        sidePane(seal, pillar, pillar, pillar + 0.085, pillar + 0.085)
        sidePane(glass, pillar + 0.085, pillar + 0.085, rear - 0.217, topB - 0.149)
        sidePane(c, rear - 0.217, topB - 0.149, rear, topB)
      }
    } else sidePane(c, pillar, pillar, rear, topB)
    const mirror = front + (van ? 0.358 : 0.233)
    b.box(seal, s * (e + 0.077), base + 0.08, mirror, 0.249, 0.102, 0.124)
    if (!b.detail) continue
    b.box(alloy, s * (e + 0.093), base + 0.08, mirror + 0.064, 0.184, 0.074, 0.011)
    b.box(c, s * (e + 0.09), base + 0.084, mirror - 0.059, 0.203, 0.1, 0.062)
    for (const z of van || coupe ? [pillar - 0.16] : [pillar - 0.16, 0.795]) {
      b.box(seal, s * car.a, belt - 0.116, z, 0.018, 0.053, 0.181)
      b.box(alloy, s * (car.a + 0.011), belt - 0.103, z, 0.019, 0.022, 0.161)
    }
    b.rod(seal, side(front, 0, 0.005), side(topF, 1, 0.005), 0.017, 0.017, 5)
    b.rod(seal, side(topF, 1), side(topB, 1), 0.023, 0.023, 5)
    b.rod(alloy, side(front, 0), side(panel ? pillar : rear, 0), 0.014, 0.014, 5)
    if (panel || estate) {
      b.box(seal, s * 0.646, h + 0.032, topF + span / 2, 0.042, 0.037, span - 0.36)
      for (const z of [topF + 0.208, topB - 0.208]) b.box(seal, s * 0.646, h - 0.001, z, 0.055, 0.093, 0.095)
    }
  }
}

// Side rails and a rounded leading edge on the high-roof delivery trucks.
function boxVan(b: Body, { a, belt, l }: Shape) {
  const wall = 0xd7d3c9
  b.box(wall, 0, 1.439, 0.839, 2 * a, 1.21, 3.023)
  b.box(seal, 0, 0.843, 0.851, 2 * a + 0.028, 0.079, 3.056)
  for (const s of [-1, 1]) {
    b.box(0x767574, s * a, (belt + 2.035) / 2, -0.672, 0.051, 1.048, 0.059)
    b.box(alloy, s * a, 1.481, l - 0.039, 0.05, 1.16, 0.052)
    b.box(alloy, s * a, 2.043, 0.85, 0.045, 0.037, 3.07)
    if (b.detail) {
      for (const z of [-0.6, 0.83, 2.3]) {
        b.box(0xa9a69f, s * (a + 0.002), 1.455, z, 0.009, 1.132, 0.011)
        for (let j = 0; j < 8; j++) b.box(0x74716e, s * (a + 0.011), 0.94 + j * 0.145, z, 0.01, 0.015, 0.016)
      }
      b.box(alloy, s * (a + 0.006), 0.922, 0.85, 0.027, 0.051, 3.03)
    }
    b.box(seal, s * 0.146, 1.475, l - 0.023, 0.023, 1.129, 0.026)
    for (const y of [1.041, 1.523, 1.889]) b.box(alloy, s * 0.911, y, l - 0.014, 0.123, 0.058, 0.049)
  }
  b.rod(alloy, [-a, 2.007, -0.634], [a, 2.007, -0.634], 0.072, 0.072, 10)
}

// The wet road and both levels of vehicle detail use the same lamp centres.
function lamps({ a, l, belt, coupe, van, panel }: Shape) {
  const width = van ? 0.137 : coupe ? 0.417 : 0.342
  return {
    front: new T.Vector3(a - 0.305, belt - (coupe ? 0.235 : 0.183), -l - 0.047),
    rear: new T.Vector3(a - 0.087 - width / 2, belt - 0.171, l + 0.055),
    width,
    height: panel ? 0.257 : 0.159,
  }
}

function trim(b: Body, car: Shape) {
  const { c, a, l, h, belt, coupe, van, panel, pickup, delivery, cab } = car
  const lights = lamps(car)
  const dark = coupe || delivery
  for (const s of [-1, 1]) {
    // Front and rear valances, wraparound bumpers, plates and tailpipe.
    const y = s < 0 ? belt - (coupe ? 0.244 : 0.188) : belt - 0.157
    const z = s * l
    b.box(c, 0, (y + 0.391) / 2, z - s * 0.056, 2 * (a - 0.077), y + 0.18 - 0.391, 0.112)
    b.box(dark ? seal : alloy, 0, 0.395, z - s * 0.018, 2 * (a - 0.012), 0.147, 0.195)
    b.box(rubber, 0, 0.417, z + s * 0.073, 2 * (a - 0.035), 0.041, 0.027)
    if (s < 0 || coupe) b.box(rubber, 0, y, z + s * 0.013, 2 * a - 0.145, 0.189, 0.047)
    const plate = van ? 0.439 : coupe ? 0.581 : 0.589
    b.box(seal, 0, plate, z + s * 0.062, 0.391, 0.178, 0.071)
    b.box(
      course.id === 'shanghai'
        ? cab || coupe
          ? 0x85edaa
          : 0x256bd3
        : (s === 1 && course.id === 'london') || course.id === 'sydney' || course.id === 'tokyo'
          ? 0xf6ba37
          : 0xe5decd,
      0,
      plate,
      z + s * 0.1,
      0.343,
      0.14,
      0.009,
    )
    if (b.detail) {
      for (let i = -3; i <= 3; i++) b.box(0x454348, i * 0.039, plate, z + s * 0.107, i % 3 ? 0.024 : 0.012, 0.052, 0.009)
      if (s < 0) {
        for (let i = -2; i <= 2; i++) b.box(0x676667, 0, y + i * 0.037, z - 0.038, 0.777, 0.01, 0.009)
      } else {
        b.box(chrome, 0, belt - 0.069, z + 0.03, 0.087, 0.029, 0.032)
        b.rod(0x555257, [0.594, 0.232, l - 0.286], [0.594, 0.232, l + 0.026], 0.042)
      }
    }

    // Lamps, with a separate silver reflector and inset reverse lens at the rear.
    const { front, rear, width, height } = lights
    const lampY = front.y
    const dusk = course.id === 'tokyo' || course.id === 'london' || course.id === 'shanghai'
    const lampStart = b.c.length
    b.box(0xf4efe0, s * front.x, lampY, front.z, 0.382, coupe ? 0.092 : 0.137, 0.041)
    b.box(amber, s * (a - 0.098), lampY, -l - 0.033, 0.086, 0.131, 0.066)
    const x = s * rear.x
    b.box(seal, x, rear.y, l + 0.023, width + 0.048, height + 0.033, 0.069)
    b.box(course.id === 'tokyo' ? 0xff101b : red, x, rear.y, rear.z, width, height, 0.052)
    b.box(0xf1d8b6, x - s * width * 0.33, belt - 0.203, l + 0.083, width * 0.228, 0.048, 0.012)
    if (dusk) for (let k = lampStart; k < b.c.length; k++) b.c[k] *= course.id === 'london' ? 3 : 12
    if (b.detail) {
      b.box(0x750f1b, x, belt - 0.15, l + 0.084, width, 0.018, 0.009)
      b.box(0x524f4c, s * (a - 0.284), lampY, -l - 0.068, 0.014, 0.135, 0.013)
    }
  }
  if (pickup) {
    b.box(0x343332, 0, 0.664, 1.317, 1.856, 0.125, 2.034)
    for (const s of [-1, 1]) b.box(c, s * 0.901, 0.839, 1.338, 0.103, 0.395, 2.049)
    for (let x = -0.75; x <= 0.75; x += 0.15) b.box(0x4b4744, x, 0.734, 1.306, 0.035, 0.019, 1.967)
  }
  if (delivery) boxVan(b, car)
  if (pickup && course.id === 'sydney') {
    for (const z of [-0.43, 0.21]) b.box(seal, 0, h + 0.038, z, 1.68, 0.08, 0.12)
    b.ball(0x4fbfc5, -0.24, h + 0.15, 0.21, 0.34, 0.075, 1.57)
    b.ball(0xffaf3e, 0.39, h + 0.15, 0.13, 0.31, 0.072, 1.43)
    b.box(0xf7f3de, -0.24, h + 0.224, 0.17, 0.047, 0.011, 2.53)
  }
  if (panel && (course.id === 'cape' || course.id === 'rio')) {
    for (const side of [-1, 1]) {
      b.box(course.id === 'cape' ? 0xe1ae1e : 0x126b97, side * a, 0.786, 0, 0.031, 0.18, 4.44)
      for (const z of [-0.14, 0.81, 1.76]) b.box(glass, side * (a - 0.081), 1.48, z, 0.069, 0.68, 0.872, 0, 0, -side * 0.064)
    }
    b.box(course.id === 'cape' ? 0xd8a436 : 0x267b9b, 0, 0.79, l + 0.046, 1.75, 0.17, 0.045)
  }
  if (cab) {
    b.box(seal, 0, h + 0.016, 0, 0.499, 0.052, 0.186)
    b.box(0xeedc9a, 0, h + 0.079, 0, 0.433, 0.103, 0.141)
    for (const s of [-1, 1]) {
      const band =
        course.id === 'shanghai'
          ? 0xe7fffe
          : course.id === 'rio'
            ? 0x245488
            : course.id === 'tokyo'
              ? 0xf5e5af
              : course.id === 'sydney'
                ? 0x2a69b2
                : seal
      b.box(band, s * a, 0.602, 0, 0.015, course.id === 'sf' ? 0.039 : 0.154, 2.06)
      if (course.id === 'london') {
        b.box(chrome, 0, 0.634, -l - 0.069, 0.682, 0.581, 0.04)
        for (let i = -4; i <= 4; i++) b.box(seal, i * 0.067, 0.627, -l - 0.096, 0.046, 0.522, 0.018)
        b.rod(chrome, [s * 0.62, 0.728, -l - 0.036], [s * 0.62, 0.728, -l - 0.13], 0.159)
      }
      if (b.detail && course.id === 'sf')
        for (let i = 0; i < 17; i++)
          b.box(0x30291c, s * (a + 0.003), 0.644 + (i % 2) * 0.056, -0.897 + 0.107 * i, 0.021, 0.056, 0.107)
    }
  }
  if (coupe) {
    b.box(c, 0, 0.917, 1.961, 1.651, 0.04, 0.172)
    for (const s of [-1, 1]) b.box(c, s * 0.689, 0.863, 1.95, 0.039, 0.094, 0.099)
    for (let i = 1; i < 7; i++) {
      const t = i / 7
      b.box(seal, 0, mix(h - 0.034, belt + 0.053, t), mix(car.topB, car.rear, t), 1.37 + t * 0.192, 0.023, 0.121, 0.099)
    }
  }
  return lights
}

// A short-wheelbase double decker, with two continuous window bands.
function bus(b: Body) {
  const paint = 0xc72027,
    blind = 0x171a21
  b.box(blind, 0, 0.58, 0, 1.97, 0.43, 8.15)
  b.box(paint, 0, 2.44, 0, 2.31, 3.64, 8.47)
  b.box(0xebe8d7, 0, 4.28, 0, 2.24, 0.069, 8.38)
  for (const d of [-1, 1]) {
    for (const z of [-2.76, 2.72]) wheel(b, d * 1.155, z, 0.495)
    b.box(paint, d * 1.03, 0.546, 0, 0.24, 0.36, 4.12)
    b.box(0xf6d7a1, d * 1.162, 2.52, 0, 0.021, 0.065, 8.43)
    for (const h of [1.72, 3.514]) {
      for (let i = -3; i <= 3; i++) {
        b.box(blind, d * 1.164, h, i * 1.164, 0.039, 1.16, 1.12)
        b.box(0x36414c, d * 1.187, h, i * 1.164, 0.02, 1.021, 1.013)
        b.box(0x141820, d * 1.206, h + 0.27, i * 1.164, 0.017, 0.061, 1.045)
      }
      b.box(blind, 0, h, d * 4.246, 2.19, 1.21, 0.054)
      b.box(0x364555, 0, h, d * 4.291, 2.06, 1.07, 0.032)
      b.box(0x171625, 0, h, d * 4.318, 0.058, 1.07, 0.028)
    }
    b.box(rubber, 0, 0.556, d * 4.207, 2.28, 0.24, 0.183)
    b.box(blind, 0, 2.566, d * 4.254, 2.12, 0.433, 0.058)
    for (let k = -8; k <= 7; k++) if (k % 4) b.box(0xffbf44, k * 0.085, 2.58, d * 4.304, 0.051, 0.137, 0.055)
    b.box(0xf2b73d, 0, 0.82, d * 4.272, 0.63, 0.16, 0.037)
    for (const dx of [-1, 1]) b.box(d === 1 ? 0xff3f2e : 0xfffbde, dx * 0.934, 0.837, d * 4.289, 0.26, 0.158, 0.056)
  }
}

export function vehicle(kind: Kind, paint: number, detail: boolean, comic = false) {
  const b = new Body(detail && !comic)
  if (kind === 'bus') bus(b)
  else if (kind === 'semi') trailer(b)
  else {
    const car = shape(kind, paint, comic)
    fenders(b, car)
    cabin(b, car)
    const lights = trim(b, car)
    const model = b.model(comic)
    model.geometry.userData.lamps = lights
    return model
  }
  return b.model(comic)
}

export function door(kind: Kind, paint: number, comic = false) {
  const { c, h, belt } = shape(kind, paint, comic)
  const b = new Body(!comic)
  const upper = h - 0.075
  b.box(c, 0, (belt + 0.285) / 2, 0.725, 0.099, belt - 0.285, 1.45)
  b.box(seal, 0.064, (belt + 0.33) / 2, 0.727, 0.051, belt - 0.366, 1.365)
  b.box(0x6f6356, 0.098, 0.61, 0.687, 0.089, 0.064, 0.718)
  const corner: Point = [0.111, upper, kind === 'coupe' ? 0.727 : 0.554]
  b.surface(
    glass,
    [
      [[0, belt, 0.004], corner],
      [
        [0, belt, 1.421],
        [0.111, upper, 1.421],
      ],
    ],
    1,
  )
  b.rod(c, [0, belt, 0.004], corner, 0.024)
  b.rod(c, corner, [0.111, upper, 1.42], 0.031)
  b.rod(c, [0.111, upper, 1.42], [0, belt, 1.42], 0.038)
  b.box(amber, 0, 0.599, 1.451, 0.094, 0.206, 0.026)
  b.box(alloy, -0.06, belt - 0.09, 1.221, 0.028, 0.031, 0.189)
  return b.model(comic)
}

// Keep the centre 10.5 metres free below the box for the duck-under line.
function trailer(b: Body) {
  const cab = 0x94272a,
    wall = 0xbdbab1
  const dirt = random(51)
  b.box(wall, 0, 2.994, 0, 2.612, 2.994, 15.6)
  b.box(0x484649, 0, 1.484, 0, 2.66, 0.126, 15.69)
  b.box(alloy, 0, 1.571, 0, 2.69, 0.079, 15.69)
  b.box(0x696969, 0, 4.457, 0, 2.68, 0.11, 15.7)
  b.box(rubber, 0, 1.077, -7.911, 2.043, 0.477, 5)
  b.box(rubber, 0, 1.077, 6.674, 2.03, 0.48, 2.2)
  // Cross-members catch the light as the low camera passes below.
  for (let z = -7.5; z <= 7.5; z += 0.732) b.box(0x4a494a, 0, 1.457, z, 2.571, 0.097, 0.073)
  b.box(cab, 0, 1.439, -9.834, 2.37, 0.746, 2.773)
  b.box(rubber, 0, 0.701, -11.178, 2.434, 0.339, 0.308)
  b.box(seal, 0, 1.272, -11.233, 1.484, 0.73, 0.06)
  b.box(glass, 0, 2.38, -10.917, 2.371, 1.254, 0.133, 0.246)
  b.box(cab, 0, 2.311, -9.664, 2.383, 1.748, 2.08)
  b.box(cab, 0, 3.089, -9.79, 2.381, 0.332, 2.252)
  b.surface(
    cab,
    [
      [
        [-1.17, 3.149, -10.918],
        [1.17, 3.149, -10.918],
      ],
      [
        [-1.202, 3.468, -10.518],
        [1.202, 3.468, -10.518],
      ],
      [
        [-1.183, 3.581, -10.277],
        [1.183, 3.581, -10.277],
      ],
      [
        [-1.128, 3.613, -8.653],
        [1.128, 3.613, -8.653],
      ],
    ],
    0.58,
    true,
  )
  for (const s of [-1, 1]) {
    for (const z of [-10.403, -6.99, -5.862, 5.992, 7.151]) wheel(b, s * 1.24, z, 0.536)
    b.box(0x403d3e, s * 1.026, 0.845, -8.521, 0.329, 0.489, 1.873)
    b.box(alloy, s * 1.184, 0.708, -8.527, 0.062, 0.055, 1.833)
    const x = s * 1.207
    b.quad(cab, [x, 3.234, -10.875], [x, 3.576, -10.308], [x, 3.613, -8.653], [x, 3.234, -8.653])
    b.quad(cab, [x, 1.752, -11.171], [x, 2.962, -10.884], [x, 2.962, -9.068], [x, 1.755, -9.068])
    b.surface(
      glass,
      [
        [
          [x * 1.004, 1.923, -10.973],
          [x * 1.004, 2.842, -10.725],
        ],
        [
          [x * 1.004, 2.031, -9.513],
          [x * 1.004, 2.842, -9.513],
        ],
      ],
      1,
      s < 0,
    )
    b.box(0x551d20, x, 1.954, -9.304, 0.035, 1.716, 0.025)
    b.box(0x69232a, x, 1.457, -9.753, 0.042, 0.044, 2.773)
    b.box(0xa66e63, x, 2.976, -9.912, 0.025, 0.026, 1.786)
    b.box(0xe9d7b8, s * 0.973, 0.99, -11.266, 0.384, 0.174, 0.119)
    b.box(seal, x, 1.842, -9.502, 0.083, 0.124, 0.179)
    b.box(seal, s * 1.31, 2.133, -11.038, 0.351, 0.058, 0.394)
    b.box(seal, s * 1.472, 2.279, -11.269, 0.112, 0.449, 0.218)
    // A single, lightly weathered sheet with darker edges, seams and marker lights.
    const start = b.c.length
    b.surface(
      0xe1ded3,
      Array.from({ length: 63 }, (_, z) =>
        Array.from({ length: 13 }, (_, y): Point => [s * 1.319, 1.6 + (2.836 * y) / 12, (15.6 * z) / 62 - 7.8]),
      ),
      0.055,
      s < 0,
    )
    for (let k = start; k < b.c.length; k += 3) {
      const edge = Math.abs(b.p[k + 1] - 3.018) / 1.418
      const stain = 1 - 0.163 * edge ** 3 - 0.265 * dirt() ** 16
      for (let i = 0; i < 3; i++) b.c[k + i] *= stain
    }
    for (let i = 0; i <= 10; i++) {
      const z = i * 1.552 - 7.76
      b.box(0xbdbbb6, s * 1.321, 3.032, z, 0.016, 2.795, 0.022)
      if (i < 10) b.box(red, s * 1.33, 1.681, z + 0.743, 0.027, 0.119, 0.324)
    }
    for (const z of [-7.79, 7.79]) b.box(0x565758, s * 1.328, 3, z, 0.049, 2.932, 0.087)
  }
}
