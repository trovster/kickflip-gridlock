import * as T from 'three'
import { course, random } from './run'
import type { Course } from './courses'

export type Climate = {
  direction: [number, number, number]
  sun: number
  power: number
  ambient: number
  fog: number
  range: number
  sky: string[]
  mist: number
  glow: number
  bloom?: number
  shafts: number
  grade: [exposure: number, saturation: number, warmth: number]
}
export const climates: Record<Course['id'], Climate> = {
  sf: {
    direction: [-22, 29, -61],
    sun: 0xffe8cc,
    power: 8.35,
    ambient: 0.56,
    fog: 0xe4e5e5,
    range: 190,
    sky: ['#7b9fb9', '#a9c6da', '#e5e6e9', '#f8f0eb'],
    mist: 1,
    glow: 1,
    shafts: 0.51,
    grade: [1.21, 1.16, 0.65],
  },
  rio: {
    direction: [32, 33, -48],
    sun: 0xffddab,
    power: 7.7,
    ambient: 0.94,
    fog: 0xffddbc,
    range: 201,
    sky: ['#689fbe', '#95c9d9', '#ffd5a0', '#fff2ce'],
    mist: 1.18,
    glow: 1.17,
    shafts: 0.63,
    grade: [1.12, 1.14, 0.66],
  },
  london: {
    direction: [-15, 46, -34],
    sun: 0xe7f3ff,
    power: 1.43,
    ambient: 1.62,
    fog: 0xc1cbd1,
    range: 98,
    sky: ['#718497', '#a8b5bf', '#bac5cb', '#ccd5dd'],
    mist: 4.75,
    glow: 0.06,
    shafts: 0.38,
    grade: [1.18, 1.21, -0.16],
  },
  sydney: {
    direction: [-19, 60, -31],
    sun: 0xfff6e2,
    power: 5.32,
    ambient: 1.07,
    fog: 0xc8e6f7,
    range: 226,
    sky: ['#1765a6', '#4598cf', '#8dd8ed', '#d6f4ff'],
    mist: 0.52,
    glow: 0.72,
    shafts: 0.28,
    grade: [1.12, 1.11, 0.18],
  },
  tokyo: {
    direction: [-18, 45, 34],
    sun: 0x697acc,
    power: 1.65,
    ambient: 0.66,
    fog: 0x424663,
    range: 145,
    sky: ['#0d1539', '#222752', '#584e75', '#9c648f'],
    mist: 1.16,
    glow: 0.04,
    bloom: 0.86,
    shafts: 0.17,
    grade: [1.34, 1.18, -0.45],
  },
  paris: {
    direction: [18, 19, -60],
    sun: 0xffba80,
    power: 8.46,
    ambient: 0.89,
    fog: 0xf5be99,
    range: 172,
    sky: ['#6e7196', '#b88ca5', '#fda07f', '#ffdf9e'],
    mist: 1.5,
    glow: 1.12,
    shafts: 0.62,
    grade: [1.25, 1.15, 0.88],
  },
  cape: {
    direction: [27, 52, -37],
    sun: 0xffefda,
    power: 6.2,
    ambient: 0.85,
    fog: 0xd4e3e7,
    range: 224,
    sky: ['#256595', '#6fadc8', '#ace1ee', '#e6efe9'],
    mist: 0.69,
    glow: 0.8,
    shafts: 0.39,
    grade: [1.12, 1.14, 0.38],
  },
  shanghai: {
    direction: [22, 28, -53],
    sun: 0xffb08a,
    power: 2.86,
    ambient: 1.13,
    fog: 0x8f8caf,
    range: 175,
    sky: ['#202758', '#465e9f', '#bb7894', '#ffb385'],
    mist: 1.24,
    glow: 0.23,
    shafts: 0.31,
    grade: [1.23, 1.16, 0.26],
  },
}

// Local space around the chase camera keeps the particle budget constant.
export function weather() {
  const rain = course.id === 'tokyo',
    wind = course.id === 'cape'
  const rand = random(53)
  const count = rain ? 1750 : wind ? 90 : 0
  const geo = new T.BufferGeometry()
  const points = new T.BufferAttribute(new Float32Array(count * 6), 3)
  const seeds = Array.from({ length: count }, () => [rand() * 24, rand() * 13, rand() * 28])
  geo.setAttribute('position', points)
  const lines = new T.LineSegments(
    geo,
    new T.LineBasicMaterial({
      color: rain ? 0xaacafa : 0xd2a24d,
      transparent: true,
      opacity: rain ? 0.31 : 0.79,
      depthWrite: false,
    }),
  )
  lines.frustumCulled = false
  lines.visible = count > 0
  function update(s: number, y: number, t: number) {
    if (!count) return
    lines.position.set(0, y, -s)
    seeds.forEach(([a, b, c], i) => {
      const x = ((a + t * (rain ? 2 : 7)) % 24) - 12
      const z = ((c + s) % 28) - 23
      const h = rain ? 13 - ((b + 18 * t) % 13) : 0.16 + b * 0.085 + 0.22 * Math.sin(t * 5 + a)
      points.setXYZ(i * 2, x, h + z * 0.14, z)
      points.setXYZ(i * 2 + 1, x + (rain ? 0.037 : 0.14), h + z * 0.14 + (rain ? -0.34 : 0.06 * Math.sin(t * 8 + a)), z)
    })
    points.needsUpdate = true
  }
  return { lines, update }
}
