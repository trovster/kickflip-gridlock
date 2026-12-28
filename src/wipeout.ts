import * as T from 'three'
import { paint, pi, span } from './geometry'
import { clamp, mix, random, smooth, type Run } from './run'
import type { Skater } from './skater'

const up = new T.Vector3(0, 1, 0)
const coast = (t: number) => 1 - (1 - clamp(t)) ** 2
const slideX = (r: Run, t: number) => r.fallSide * coast(t / 1.45) * (2.05 + 0.035 * r.speed)
const slideZ = (r: Run, t: number) => (r.cause === 'door' ? 0.38 : 1.06) * coast(t / 0.76)

// Small clouds of grit left behind at the first impact and along the skid.
export function scuff() {
  const group = new T.Group()
  const map = paint(64, 64, (g) => {
    const dust = g.createRadialGradient(32, 32, 0, 32, 32, 32)
    dust.addColorStop(0, '#f3d4af')
    dust.addColorStop(0.46, '#e5c6a666')
    dust.addColorStop(1, '#dbbca000')
    g.fillStyle = dust
    g.fillRect(0, 0, 64, 64)
  })
  const rand = random(57)
  const puffs = Array.from({ length: 13 }, (_, i) => {
    const sprite = new T.Sprite(new T.SpriteMaterial({ map, depthWrite: false }))
    group.add(sprite)
    return { sprite, lag: 0.37 * (i / 13) ** 2, spread: rand() - 0.5, drift: rand() - 0.5, size: rand() + 0.58 }
  })
  function update(r: Run) {
    const age = r.fallTime - r.groundImpact
    group.visible = r.falling && age >= 0 && age < 0.87
    if (!group.visible) return
    for (const { sprite, lag, spread, drift, size } of puffs) {
      const t = clamp((age - lag) / 0.56)
      sprite.visible = t > 0 && t < 1
      const start = r.groundImpact + lag
      sprite.position.set(
        slideX(r, start) + spread * (1.25 + t) - r.fallSide * 0.5 * t,
        0.075 + size * t * 0.29,
        slideZ(r, start) + drift * (1.2 + t),
      )
      sprite.scale.setScalar((0.24 + t) * size)
      sprite.material.opacity = 0.38 * Math.sin(Math.PI * Math.sqrt(t)) * (1 - t)
    }
  }
  return { group, update }
}

// Bend a joint away from the road while preserving the segment length.
function extend(mesh: T.Mesh, start: T.Vector3, direction: T.Vector3, length: number, clearance: number, blend: number) {
  if (blend < 1) {
    direction.normalize().lerp(up.clone().applyQuaternion(mesh.quaternion), 1 - blend)
    length = mix(mesh.scale.y, length, blend)
  }
  const dy = Math.max(clearance - start.y, direction.normalize().y * length)
  direction.y = 0
  direction.setLength(Math.sqrt(Math.max(0, length * length - dy * dy)))
  direction.y = dy
  const end = direction.add(start)
  span(mesh, start, end)
  return end
}

// The impact pose is rebuilt from the frozen riding pose every frame, so
// a bail mid-flip starts at the actual positions of the feet and board.
export function wipeout(skater: Skater, r: Run) {
  const { body, shirt, head, limbs, deck, contact, skid } = skater
  const { fallTime: t, fallSide: side } = r
  if (t === 0) return

  // Work in the road plane, independent of the direction of an aerial spin.
  for (const part of body.children) {
    part.position.applyQuaternion(body.quaternion).add(body.position)
    part.quaternion.premultiply(body.quaternion)
  }
  body.position.setScalar(0)
  body.quaternion.identity()

  const impact = r.groundImpact
  const drop = clamp(t / impact)
  const brace = smooth(t / 0.25)
  const roll = smooth((t - impact + 0.13) / 0.69)
  const settle = smooth((t - impact - 0.33) / 0.46)
  const heading = -side * (2.4 - 0.64 * coast(t / 1.45))
  const twist = side * (5.74 * roll + 0.32 * settle)
  const torso = new T.Quaternion().setFromEuler(
    new T.Euler(-0.58 - 0.99 * smooth((drop - 0.32) / 0.68), heading, 0, 'YXZ'),
  ).multiply(new T.Quaternion().setFromAxisAngle(up, twist))
  const hips = shirt.position
  hips.x += slideX(r, t)
  hips.z += slideZ(r, t)
  const bounce = Math.sin(pi * clamp((t - impact) / 0.24))
  const support = 0.18 + 0.13 * Math.sin(twist) ** 2 + 0.034 * Math.sin(twist / 2) ** 2 + 0.085 * bounce
  hips.y = mix(hips.y, support, drop ** 2) + 0.115 * Math.sin(drop * pi)
  shirt.quaternion.slerp(torso, brace)
  shirt.morphTargetInfluences![0] *= 1 - brace
  shirt.morphTargetInfluences![1] *= 1 - brace
  const local = (x: number, y: number, z: number) => new T.Vector3(x, y, z).applyQuaternion(shirt.quaternion)
  const joint = (x: number, y: number, z: number) => local(x, y, z).add(hips)
  head.position.copy(joint(0, mix(0.747, 0.73, brace), mix(-0.058, -0.032, brace)))
  head.quaternion.slerp(torso, brace)
  head.rotateY(side * (0.36 * brace + 0.78 * settle))
  head.rotateX(-0.26 * Math.sin(roll * pi))

  for (const { sign, thigh, shin, foot, arm, fore } of limbs) {
    const lead = side * sign
    // Spread the hands on impact, draw them in to roll over a shoulder,
    // then let the trailing arm and bent knee drag along the asphalt.
    const tuck = Math.sin(roll * pi)
    const shoulder = joint(sign * 0.197, 0.471, 0)
    const reach = local(sign * (0.86 - 0.48 * tuck), 0.46 * lead - 0.26 * tuck, -0.75)
    reach.lerp(local(0.62 * sign, 0.69 * lead, 0), settle)
    reach.y = mix(reach.y, -0.76, settle)
    const elbow = extend(arm, shoulder, reach, 0.321, 0.082, brace)
    const palm = local(sign * (0.29 - 0.68 * tuck), 0.88 - 0.52 * tuck, -1 + 0.93 * settle)
    palm.lerp(local(-0.36, 0.84 * lead, 0), settle)
    palm.y = mix(palm.y, -0.3, settle)
    // The fingers extend another 40% of the forearm beyond the wrist.
    extend(fore, elbow, palm, 0.293, 0.048 + 0.285 * (elbow.y - 0.048), brace)

    const legs = smooth(t / 0.36)
    const hip = joint(sign * 0.098, 0, 0).lerp(thigh.position, 1 - legs)
    const flex = 0.12 + 0.75 * tuck + 0.26 * (1 - drop) + 0.52 * settle * Math.max(0, lead)
    const knee = extend(thigh, hip, local(0.28 * sign, -Math.cos(flex), -Math.sin(flex)), 0.401, 0.1, legs)
    const kick = 0.25 + 0.79 * Math.sin(drop * pi) + 0.52 * tuck + 0.17 * lead - 0.19 * settle
    foot.quaternion.slerp(torso, legs)
    foot.rotateY((pi / 2 + 0.48 * sign) * legs)
    foot.rotateZ(-kick * legs)
    const sole = new T.Vector3(-0.021, 0.092, 0).lerp(
      new T.Vector3(-0.021, 0.092, 0).applyQuaternion(foot.quaternion), legs,
    )
    const normal = up.clone().applyQuaternion(foot.quaternion.clone().invert())
    const clearance = sole.y + 0.146 * Math.abs(normal.x) - 0.038 * normal.x + 0.052 * Math.abs(normal.z)
    const ankle = extend(shin, knee, local(0.14 * sign, -Math.cos(kick), Math.sin(kick)), 0.39, Math.max(0.1, clearance), legs)
    foot.position.copy(ankle.sub(sole))
  }

  // The board skips off the tarmac twice before coming to rest wheels up.
  const fly = clamp(t / (impact + 0.05))
  const skip = clamp((t - impact - 0.05) / 0.29)
  const pitch = 0.47 * Math.sin(pi * fly) + 0.13 * Math.sin(pi * skip)
  const yaw = side * coast(t / 1.34) * 5.03
  deck.position.x += side * 0.66 * coast(t / 1.2)
  deck.position.z += 2.06 * coast(t / 1.42)
  deck.position.y = mix(deck.position.y, 0.066, fly ** 2) + 0.44 * Math.sin(pi * fly) + 0.12 * Math.sin(pi * skip)
  deck.quaternion.slerp(new T.Quaternion(), smooth(fly * 2))
  deck.rotateY(yaw)
  deck.rotateX(pitch)
  deck.rotateZ(side * pi * smooth(fly))
  contact.visible = deck.position.y < 0.47
  contact.position.set(deck.position.x, 0.032, deck.position.z)
  contact.rotation.z = yaw
  skid.visible = hips.y < 0.55
  skid.position.set(hips.x, 0.034, hips.z)
  skid.rotation.z = heading
}
