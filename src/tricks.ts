import { Euler, Quaternion, Vector3 } from 'three'
import { bend, pi, span } from './geometry'
import { backflip, balanceLimit, smooth, type Run } from './run'
import type { Skater } from './skater'

type Limb = Skater['limbs'][number]
const rotation = (x: number, y = 0, z = 0) => new Quaternion().setFromEuler(new Euler(x, y, z, 'YXZ'))
const joint = (rider: Skater, x: number, y: number, z: number) =>
  new Vector3(x, y, z).applyQuaternion(rider.shirt.quaternion).add(rider.shirt.position)

function arm(rider: Skater, limb: Limb, target: Vector3, guide: Vector3, amount: number) {
  const { sign, arm, fore } = limb
  const shoulder = joint(rider, sign * 0.197, 0.471, 0)
  const wrist = new Vector3(0, fore.scale.y, 0).applyQuaternion(fore.quaternion).add(fore.position).lerp(target, amount)
  const elbow = bend(shoulder, wrist, guide, 0.305).lerp(fore.position, 1 - amount)
  span(arm, shoulder, elbow)
  span(fore, elbow, wrist)
}

function leg(rider: Skater, limb: Limb, target: Vector3, angle: Quaternion, guide: Vector3, amount: number) {
  const { sign, thigh, shin, foot } = limb
  const hip = joint(rider, sign * 0.098, 0, 0).lerp(thigh.position, 1 - amount)
  foot.position.lerp(target, amount)
  foot.quaternion.slerp(angle, amount)
  const ankle = new Vector3(-0.021, 0.092, 0).applyQuaternion(foot.quaternion).add(foot.position)
  const knee = bend(hip, ankle, guide, 0.404).lerp(shin.position, 1 - amount)
  span(thigh, hip, knee)
  span(shin, knee, ankle)
}

export function aerial(rider: Skater, r: Run) {
  const { body, shirt, head, deck } = rider
  const f = r.flip
  const amount = smooth(f / 0.33) * smooth((1 - f) / 0.33)
  if (r.move === backflip) {
    // Pitch about the centre of mass, keeping the grip tape under the feet.
    // The existing yaw still allows a simultaneous spin.
    const pivot = new Vector3(0, 0.79, 0)
    body.rotation.x = 2 * pi * smooth(f)
    body.position.add(pivot).sub(pivot.applyQuaternion(body.quaternion))
    shirt.position.y -= 0.12 * amount
    shirt.quaternion.slerp(rotation(-0.75, -0.45), amount)
    head.position.copy(joint(rider, 0, 0.747, -0.058))
    head.rotation.x -= 0.28 * amount
    for (const limb of rider.limbs) {
      const s = limb.sign
      const { foot } = limb
      leg(rider, limb, foot.position, foot.quaternion, new Vector3(0.8, 0.1, s * 0.55), amount)
      arm(rider, limb, new Vector3(0.22, 0.64, s * 0.24 - 0.12), new Vector3(s, 0, -1), amount)
    }
    return
  }

  // Christ Air. Extend the legs below the body, swing the board clear of
  // the shoes and hold it by the end with both arms spread shoulder high.
  shirt.position.lerp(new Vector3(0, 0.99, 0), amount)
  shirt.quaternion.slerp(rotation(-0.04, -0.12), amount)
  head.position.copy(joint(rider, 0, 0.747, -0.058))
  head.quaternion.slerp(rotation(0.18, -0.22), amount)
  const hold = joint(rider, -0.81, 0.458, 0)
  const angle = rotation(-pi / 2, -0.13)
  angle.premultiply(rotation(0, 0, -0.22))
  const centre = hold.clone().sub(new Vector3(0, 0.03, 0.45).applyQuaternion(angle))
  const sweep = smooth(f / 0.27) * smooth((1 - f) / 0.27)
  deck.position.lerp(centre, sweep)
  deck.quaternion.slerp(angle, amount)
  for (const limb of rider.limbs) {
    const s = limb.sign
    leg(
      rider,
      limb,
      new Vector3(s * 0.16, 0.105, 0.09),
      rotation(-0.38, pi / 2 - s * 0.32),
      new Vector3(s * 0.15, 0, -1),
      amount,
    )
    arm(rider, limb, s < 0 ? hold : joint(rider, 0.81, 0.482, 0), new Vector3(s, -1, 0.2), amount)
  }
}

export function handstand(rider: Skater, r: Run) {
  const { shirt, head } = rider
  const t = r.invert
  const turn = smooth(t)
  // Keep the board level with the planted hands even when riding off a lip.
  rider.deck.position.y += (0.12 - rider.deck.position.y) * turn
  rider.deck.quaternion.slerp(rotation(0), turn)
  const plant = smooth(t / 0.53)
  const kick = smooth((t - 0.32) / 0.68)
  const danger = smooth((r.balance / balanceLimit - 0.45) / 0.55)
  const sway = turn * (0.025 + 0.205 * danger) * Math.sin(8 * r.balance)
  const bendOver = Math.sin(turn * pi)
  shirt.position.lerp(new Vector3(sway * 0.56, 1.273, 0), turn)
  shirt.position.y -= 0.25 * bendOver
  shirt.quaternion.slerp(rotation(-pi, -pi / 2), turn)
  shirt.rotateX(sway)
  head.position.copy(joint(rider, 0, 0.747, -0.058))
  head.quaternion.slerp(rotation(-pi + 0.39 + sway, -pi / 2), turn)
  for (const limb of rider.limbs) {
    const s = limb.sign
    // Each hand plants over a truck before the legs swing up and separate.
    arm(rider, limb, new Vector3(0, 0.23, s * 0.236), new Vector3(-1, 0, s), plant)
    const foot = new Vector3(sway * 1.36 + 0.09 * s, 2.142 - 0.08 * danger, s * (0.225 + 0.16 * danger))
    foot.x -= 0.58 * Math.sin(kick * pi)
    leg(rider, limb, foot, rotation(pi, -pi / 2 + s * 0.3), new Vector3(1, 0.1, s * 0.45), kick)
  }
}
