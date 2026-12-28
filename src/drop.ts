import * as T from 'three'
import { pi, span } from './geometry'
import { clamp, mix, smooth, wheelsDown, dropDuration } from './run'
import type { Skater } from './skater'

// Bend a pair of limbs towards a guide, keeping the hand or foot planted.
function bend(a: T.Vector3, b: T.Vector3, guide: T.Vector3, length: number) {
  const axis = b.clone().sub(a)
  const half = axis.length() * 0.5
  axis.normalize()
  guide.addScaledVector(axis, -guide.dot(axis)).normalize()
  return a
    .clone()
    .lerp(b, 0.5)
    .addScaledVector(guide, Math.sqrt(Math.max(0, length * length - half * half)))
}

// At rest this is also the editor pose. On the hill, the skater stands a
// step uphill of the board's landing spot with the graphic facing the camera.
// Blend into the ordinary riding rig, so no joints snap on the first metre.
export function dropBoard(rider: Skater, t: number, pitch: number, idle: number, studio = false) {
  const { deck, shirt, head } = rider
  const phase = (a: number, b: number) => clamp((t - a) / (b - a))
  const release = 0.23
  const hand = smooth(phase(0, release))
  const flight = phase(release, wheelsDown)
  const open = smooth(phase(release, 0.56))
  const settle = smooth(phase(0.62, dropDuration))
  const weight = smooth(phase(0.19, 0.73))
  const start = studio ? new T.Vector3() : new T.Vector3(0.45, 0, 0.68)
  const down = Math.sin(pi * phase(0.03, 0.625))
  const load = Math.sin(pi * phase(0.56, dropDuration))
  const breath = Math.sin(2.1 * idle) * 0.008 * (1 - hand)

  // Lift the tail clear, then throw it downhill. The deck rotates about
  // its centre of mass in free fall before the trucks meet the asphalt.
  const arc = 0.5 * 9.81 * Math.cos(pitch) * (wheelsDown - release) ** 2
  const rebound = Math.sin(pi * phase(wheelsDown, wheelsDown + 0.078))
  const height = mix(0.485 + 0.057 * hand, 0.12, flight) + arc * flight * (1 - flight) + 0.009 * rebound
  deck.position.set(-0.45, height, -0.17).add(start)
  if (studio) deck.rotation.set(-pi / 2, pi, 0, 'YXZ')
  else {
    deck.position.z *= 1 - smooth(t / wheelsDown)
    deck.rotation.set((-pi / 2 + 0.17 * hand) * (1 - flight), -0.34 * (1 - smooth(t / wheelsDown)), 0, 'YXZ')
  }
  const grip = new T.Vector3(0, 0.025, 0.478).applyQuaternion(deck.quaternion).add(deck.position)

  const hips = new T.Vector3(0, 0.879 + breath, -0.016).add(start)
  hips.lerp(shirt.position, weight)
  hips.y -= 0.13 * down + 0.105 * load
  shirt.position.copy(hips)
  shirt.morphTargetInfluences!.fill(0)
  shirt.morphTargetInfluences![2] = 1 - weight
  const torso = new T.Quaternion().setFromEuler(new T.Euler(-0.05 - pitch - 0.22 * down, 0.05, -0.033 + 0.13 * down))
  shirt.quaternion.slerp(torso, 1 - weight)
  const onShirt = (x: number, y: number, z: number) => new T.Vector3(x, y, z).applyQuaternion(shirt.quaternion).add(hips)
  head.position.copy(onShirt(0, 0.747, -0.058))
  const look = new T.Quaternion().setFromEuler(
    new T.Euler(-0.04 - pitch - 0.25 * down, studio ? -0.1 : 0.32 + 0.17 * down + 0.045 * Math.sin(idle), 0.022),
  )
  head.quaternion.slerp(look, 1 - weight)

  for (const { sign: s, thigh, shin, foot, arm, fore } of rider.limbs) {
    const front = s < 0
    const stride = front ? phase(0.22, 0.615) : phase(0.425, 0.795)
    const step = smooth(stride)
    const toe = pi / 2 - s * 0.22
    const footStart = new T.Vector3(0.193 * s, 0, 0.045 * s).add(start)
    footStart.x += 0.021 * Math.cos(toe)
    footStart.z -= 0.021 * Math.sin(toe)
    foot.position.lerp(footStart, 1 - step)
    // Swing around the falling nose, then plant the lead shoe over the truck.
    foot.position.x += (front ? 0.135 : 0.04) * Math.sin(pi * stride)
    foot.position.y += (front ? 0.224 : 0.17) * Math.sin(pi * stride)
    foot.rotation.set(0, mix(toe, foot.rotation.y, step), 0)
    const ankle = new T.Vector3(-0.021, 0.092, 0).applyQuaternion(foot.quaternion).add(foot.position)
    const hip = hips.clone().add(new T.Vector3(s * mix(0.099, 0.049, weight), 0, s * mix(0.013, 0.084, weight)))
    const pole = new T.Vector3(s * 0.4, 0, -1).lerp(new T.Vector3(0.84, 0.22, s * 0.58 - 0.2), weight)
    const knee = bend(hip, ankle, pole, 0.402).lerp(shin.position, settle)
    span(thigh, hip, knee)
    span(shin, knee, ankle)

    const shoulder = onShirt(s * 0.197, 0.471, 0)
    const reach = front ? grip : new T.Vector3(0.32, 0.78 + breath, -0.047).add(start)
    reach.lerp(onShirt(s * 0.715, 0.36, front ? -0.18 : 0.265), front ? open : smooth(phase(0.09, 0.51)))
    // Blend directions instead of endpoints so the arms retain their
    // length as the skater sweeps them in from the balancing pose.
    const elbow = bend(shoulder, reach, new T.Vector3(s * 0.45, 0, 1), 0.304)
    const upper = fore.position.clone().sub(arm.position).normalize()
    const lower = new T.Vector3(0, 1, 0).applyQuaternion(fore.quaternion)
    const forearm = reach.clone().sub(elbow).normalize().lerp(lower, settle).normalize()
    const armDir = elbow.clone().sub(shoulder).normalize().lerp(upper, settle).normalize()
    elbow.copy(shoulder).addScaledVector(armDir, mix(0.304, arm.scale.y, settle))
    const wrist = reach.copy(elbow).addScaledVector(forearm, mix(0.304, fore.scale.y, settle))
    span(arm, shoulder, elbow)
    span(fore, elbow, wrist)
  }
  if (!studio) {
    rider.contact.position.set(0.23 * (1 - weight), 0.03, 0.52 * (1 - weight))
    rider.contact.scale.x = 1.45 - 0.45 * weight
  }
}
