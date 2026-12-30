import * as T from 'three'
import { paint } from './geometry'
import { mix, random, road, smooth } from './run'
import type { StreetTraffic } from './traffic'

// Broken up across the width of the puddle, with a bright centre and soft tail.
function streak() {
  return paint(64, 128, (g) => {
    const rand = random(853)
    const image = g.createImageData(64, 128)
    image.data.fill(255)
    for (let row = 0; row < 128; row++) {
      const t = 1 - row / 127
      const ripple = (rand() - 0.5) * 0.18
      const intensity = smooth(t / 0.34) * smooth((1 - t) / 0.66) * (0.46 + 0.54 * rand())
      for (let col = 0; col < 64; col++) {
        const x = (col / 63 - 0.5) * 2 + ripple
        const core = 0.76 * Math.exp(-22 * x * x)
        const halo = 0.24 * Math.exp(-4.8 * x * x)
        image.data[(row * 64 + col) * 4 + 3] = 255 * intensity * (core + halo)
      }
    }
    g.putImageData(image, 0, 0)
  })
}

// Batch all the reflected headlights and tail lights into one draw. Subdivide
// along the street so the light follows the slope into a flat intersection.
export function lampReflections(scene: T.Scene, entries: StreetTraffic['entries']) {
  const steps = 8
  const count = entries.length * 2 * (steps + 1) * 2
  const geometry = new T.BufferGeometry()
  const position = new T.BufferAttribute(new Float32Array(count * 3), 3).setUsage(T.DynamicDrawUsage)
  const colour = new T.BufferAttribute(new Float32Array(count * 3), 3).setUsage(T.DynamicDrawUsage)
  const uv = new T.BufferAttribute(new Float32Array(count * 2), 2)
  const indices = []
  for (let i = 0; i < count; i += 2) {
    const step = (i / 2) % (steps + 1)
    uv.setXY(i, 0, step / steps)
    uv.setXY(i + 1, 1, step / steps)
    if (step < steps) indices.push(i, i + 2, i + 1, i + 1, i + 2, i + 3)
  }
  geometry.setAttribute('position', position)
  geometry.setAttribute('color', colour)
  geometry.setAttribute('uv', uv)
  geometry.setIndex(indices)
  const material = new T.MeshBasicMaterial({
    map: streak(),
    vertexColors: true,
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    fog: false,
  })
  const mesh = new T.Mesh(geometry, material)
  mesh.frustumCulled = false
  scene.add(mesh)

  const point = new T.Vector3()
  const head = new T.Color(0.57, 0.72, 1.04)
  const tail = new T.Color(0.85, 0.014, 0.028)
  return (eye: T.Vector3) => {
    let i = 0
    const height = Math.max(0.4, eye.y - road(-eye.z))
    for (const { g, model } of entries) {
      const lamps = model.geometry.userData.lamps
      if (!g.visible || !lamps) continue
      const dx = eye.x - g.position.x
      const dz = eye.z - g.position.z
      if (dz < 0 || dz > 58) continue
      const distance = Math.hypot(dx, dz)
      const facing = (dx * Math.sin(g.rotation.y) + dz * Math.cos(g.rotation.y)) / Math.max(distance, 0.1)
      const lamp: T.Vector3 = facing > 0 ? lamps.rear : lamps.front
      const light = facing > 0 ? tail : head
      const power = smooth((Math.abs(facing) - 0.08) / 0.72) * smooth((58 - distance) / 26)
      if (!power) continue
      g.updateMatrix()
      for (let side = -1; side <= 1; side += 2) {
        point.set(side * lamp.x, lamp.y, lamp.z).applyMatrix4(g.matrix)
        if (point.z >= eye.z) continue
        // Project the mirrored bulb towards the eye. Its image falls roughly
        // a third of the way along the streak and moves as the skater turns.
        const length = Math.min(0.94, 12 / distance, (2.65 * lamp.y) / (height + lamp.y))
        for (let step = 0; step <= steps; step++) {
          const t = step / steps
          const x = mix(point.x, eye.x, t * length)
          const z = mix(point.z, eye.z, t * length)
          const y = road(-z) + 0.024
          const width = 0.38 + 0.21 * t
          for (let edge = -1; edge <= 1; edge += 2) {
            position.setXYZ(i, x + edge * width, y, z)
            colour.setXYZ(i++, light.r * power, light.g * power, light.b * power)
          }
        }
      }
    }
    geometry.setDrawRange(0, (i / (2 * (steps + 1))) * steps * 6)
    for (const attribute of [position, colour]) {
      attribute.clearUpdateRanges()
      attribute.addUpdateRange(0, i * 3)
      attribute.needsUpdate = true
    }
  }
}
