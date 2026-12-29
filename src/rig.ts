import * as T from 'three'
import { bottoms, tees, type Gear } from './gear'
import { christAir, clamp, smooth, topSpeed, type Run } from './run'
import type { Skater } from './skater'

type Skin = T.SkinnedMesh<T.BufferGeometry, T.MeshStandardMaterial>
const forwardShoe = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), -Math.PI / 2)
const ankle = new T.Vector3(-0.021, 0.092, 0)
const up = new T.Vector3(0, 1, 0)
const eyeLine = new T.Vector3(0, 0.837, -0.041)
const unit = new T.Vector3(1, 1, 1)
const stretchMatrix = new T.Matrix4()

// Joint order in the supplied skin. Each arm ends with a wrist and five
// three-joint fingers. Each leg runs from hip to knee, ankle and toe.
const pelvisJoint = 2,
  chestJoint = 5,
  neckJoint = 44,
  headJoint = 45
const left = { clavicle: 6, hip: 46 }
const right = { clavicle: 25, hip: 50 }

function handFrame(bind: T.Vector3[], clavicle: number) {
  const wrist = clavicle + 3
  const palm = bind[wrist + 4].clone().sub(bind[wrist]).normalize()
  const across = bind[wrist + 1].clone().sub(bind[wrist + 7])
  const normal = palm
    .clone()
    .cross(across)
    .normalize()
    .multiplyScalar(clavicle === left.clavicle ? 1 : -1)
  const curlAxis = normal.clone().cross(palm)
  return { wrist, curlAxis, inverse: new T.Matrix4().makeBasis(palm, curlAxis, normal).transpose() }
}

type HandFrame = ReturnType<typeof handFrame>
type Contact = { grip: number; plant: number; brace: number; air: boolean; studio: boolean }

// Two travelling waves around the loose edges, plus the steady pull on the
// back of the shirt. The GPU blends these offsets before skinning, so they
// follow the cloth through a tuck, turn or inversion.
function tailor(tee: Skin) {
  const geo = tee.geometry
  const pos = geo.attributes.position
  const pull = [],
    sine = [],
    cosine = []
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      y = pos.getY(i),
      z = pos.getZ(i)
    const hem = smooth((0.38 - y) / 0.29)
    const sleeve = smooth((Math.abs(x) - 0.205) / 0.11)
    const back = smooth((z + 0.13) / 0.22)
    const free = hem * (0.35 + 0.65 * back) + 0.55 * sleeve
    const a = 23 * x + 16 * z + 28 * y
    const b = 12 * x - 19 * z + 23 * y
    pull.push(x * free * 0.08, 0.015 * free, 0.034 * free)
    sine.push(0.008 * free * Math.cos(a), 0.016 * free * Math.sin(b), 0.018 * free * Math.sin(a))
    cosine.push(0.008 * free * Math.sin(a), -0.016 * free * Math.cos(b), -0.018 * free * Math.cos(a))
  }
  geo.morphTargetsRelative = true
  geo.morphAttributes.position = [pull, sine, cosine].map((values) => new T.Float32BufferAttribute(values, 3))
  // Bake differences once. This preserves the artist's original normals
  // and normal map, including their UV seams, when the fabric is still.
  const surface = new T.BufferGeometry().setIndex(geo.index)
  function normals(delta?: number[]) {
    const points = pos.clone()
    if (delta) for (let i = 0; i < delta.length; i++) points.array[i] += delta[i]
    surface.setAttribute('position', points)
    surface.computeVertexNormals()
    return surface.attributes.normal.clone()
  }
  const rest = normals()
  geo.morphAttributes.normal = [pull, sine, cosine].map((delta) => {
    const result = normals(delta)
    for (let i = 0; i < result.array.length; i++) result.array[i] -= rest.array[i]
    return result
  })
  tee.updateMorphTargets()
}

// The model has one common bind space. The skating solver supplies absolute
// joint targets in rider space, independent of the board or camera rotation.
export class RiderRig {
  readonly model: T.Group
  readonly tee: Skin
  readonly jeans: Skin
  readonly shorts: Skin
  readonly calves: Skin
  private readonly bones: T.Bone[]
  private readonly bind: T.Vector3[]
  private readonly hands: HandFrame[]

  constructor(model: T.Group) {
    this.model = model
    this.tee = model.getObjectByName('Tee') as Skin
    this.jeans = model.getObjectByName('Jeans') as Skin
    this.shorts = model.getObjectByName('Shorts') as Skin
    this.calves = model.getObjectByName('Calves') as Skin
    this.bones = this.tee.skeleton.bones
    this.bind = this.bones.map((b) => b.position.clone())
    this.hands = [left, right].map(({ clavicle }) => handFrame(this.bind, clavicle))
    model.traverse((child) => {
      if (child instanceof T.SkinnedMesh) {
        child.castShadow = child.receiveShadow = true
        child.frustumCulled = false
      }
    })
    tailor(this.tee)
  }

  dress(gear: Gear) {
    const short = gear.legs === 'shorts' || gear.legs === 'denim'
    this.jeans.visible = !short
    this.shorts.visible = this.calves.visible = short
    this.tee.material.color.set(tees[gear.tee][1]).multiplyScalar(0.64)
    const cloth = short ? this.shorts : this.jeans
    cloth.material.color.set(bottoms[gear.legs][1]).multiplyScalar(2)
  }

  private place(index: number, origin: T.Vector3, position: T.Vector3, turn: T.Quaternion) {
    const bone = this.bones[index]
    bone.quaternion.copy(turn)
    bone.position.subVectors(this.bind[index], origin).applyQuaternion(turn).add(position)
  }

  // Swing from the parent frame to avoid a sudden twist when an arm
  // passes overhead. Stretch only along the bone, never across a sleeve.
  private aim(index: number, start: T.Vector3, end: T.Vector3, parent: T.Quaternion) {
    const bone = this.bones[index]
    const axis = this.bind[index + 1].clone().sub(this.bind[index])
    const dir = end.clone().sub(start)
    const stretch = dir.length() / axis.length() - 1
    axis.normalize()
    bone.position.copy(start)
    bone.quaternion.setFromUnitVectors(axis.clone().applyQuaternion(parent), dir.normalize()).multiply(parent)
    bone.matrixAutoUpdate = false
    bone.matrix.compose(start, bone.quaternion, unit)
    // I + (length ratio - 1) times the projection onto the bind axis.
    const { x, y, z } = axis.clone().multiplyScalar(stretch)
    // prettier-ignore
    bone.matrix.multiply(stretchMatrix.set(
      1+x*axis.x, x*axis.y, x*axis.z, 0,
      y*axis.x, 1+y*axis.y, y*axis.z, 0,
      z*axis.x, z*axis.y, 1+z*axis.z, 0,
      0,0,0,1))
    bone.matrixWorldNeedsUpdate = true
    return bone.quaternion
  }

  private hand(frame: HandFrame, wrist: T.Vector3, turn: T.Quaternion, contact: Contact) {
    const { grip, plant, brace, air, studio } = contact
    const { wrist: index, curlAxis, inverse } = frame
    const hand = this.bones[index]
    hand.position.copy(wrist)
    hand.quaternion.copy(turn)
    // Map the palm plane as well as the wrist direction. The two palms
    // must both face the tape, even though the thumbs point opposite ways.
    const align = (along: T.Vector3, facing: T.Vector3, amount: number) => {
      along.normalize()
      const side = facing.clone().cross(along).normalize()
      const target = new T.Matrix4().makeBasis(along, side, along.clone().cross(side))
      hand.quaternion.slerp(new T.Quaternion().setFromRotationMatrix(target.multiply(inverse)), amount)
    }
    if (grip) {
      if (air) align(new T.Vector3(-1, -0.24, 0), new T.Vector3(0, -1, 0), grip)
      else align(new T.Vector3(0, -1, studio ? -0.245 : 0.24), new T.Vector3(0, 0, 1), grip)
    }
    if (plant) align(new T.Vector3(1, -0.163, 0), new T.Vector3(0, -1, 0), plant)
    if (brace) {
      const reach = wrist.clone().sub(this.bones[index - 1].position)
      reach.y = 0
      align(reach, new T.Vector3(0, -1, 0), brace)
    }
    // Each finger follows the knuckles ahead of it, curling progressively
    // over the nose. Keep the thumb opposed to the fingers.
    for (let i = 1; i <= 15; i++) {
      const finger = this.bones[index + i]
      const first = (i - 1) % 3 === 0
      const previous = first ? index : index + i - 1
      const parent = this.bones[previous]
      finger.position
        .subVectors(this.bind[index + i], this.bind[previous])
        .applyQuaternion(parent.quaternion)
        .add(parent.position)
      finger.quaternion.copy(parent.quaternion)
      const flatten = first ? 0.34 : 0.05
      if (i <= 12) {
        const bend = air ? -0.34 : studio ? 0.18 : 0.07
        finger.rotateOnAxis(curlAxis, bend * grip + flatten * plant + 0.12 * brace - 0.09 * (1 - grip - plant - brace))
      } else if (first) finger.rotateOnAxis(curlAxis, 0.59 * plant - 0.26 * grip)
    }
  }

  pose(rider: Skater, r?: Run, reduce = false) {
    const { shirt, head, limbs } = rider
    const hips = shirt.position,
      torso = shirt.quaternion
    const across = limbs[1].thigh.position.clone().sub(limbs[0].thigh.position).normalize()
    const pelvis = torso.clone()
    pelvis.premultiply(new T.Quaternion().setFromUnitVectors(new T.Vector3(1, 0, 0).applyQuaternion(torso), across))
    // The lower spine carries the difference between the stance on the
    // board and the direction of the shoulders.
    const origin = this.bind[pelvisJoint]
    for (let i = pelvisJoint; i <= chestJoint; i++) {
      const weight = (i - pelvisJoint) / (chestJoint - pelvisJoint)
      this.place(i, origin, hips, pelvis.clone().slerp(torso, weight))
    }
    this.place(neckJoint, origin, hips, torso)
    this.place(headJoint, eyeLine, head.position, head.quaternion)

    const release = smooth((r?.fallTime ?? 0) / 0.18)
    const plant = smooth((r?.invert ?? 0) / 0.53) * (1 - release)
    const air = !!r && r.slow && r.move === christAir
    let holding = 0
    if (!r || r.mode === 'title') holding = 1
    else if (r.dropping) holding = 1 - smooth((r.dropTime - 0.21) / 0.13)
    else if (air) holding = smooth(r.flip / 0.33) * smooth((1 - r.flip) / 0.33)
    for (const { sign, thigh, shin, foot, arm, fore } of limbs) {
      const { hip: leg, clavicle } = sign < 0 ? left : right
      const heel = ankle.clone().applyQuaternion(foot.quaternion).add(foot.position)
      const thighTurn = this.aim(leg, thigh.position, shin.position, pelvis)
      this.aim(leg + 1, shin.position, heel, thighTurn)
      const shoe = foot.quaternion.clone().multiply(forwardShoe)
      for (let i = leg + 2; i <= leg + 3; i++) this.place(i, this.bind[leg + 2], heel, shoe)

      this.place(clavicle, origin, hips, torso)
      const upper = this.aim(clavicle + 1, arm.position, fore.position, torso)
      const wrist = up.clone().multiplyScalar(fore.scale.y).applyQuaternion(fore.quaternion).add(fore.position)
      const grip = sign < 0 ? holding * (1 - release) : 0
      if (grip) {
        const offset = air ? new T.Vector3(0.065, 0.04, 0) : new T.Vector3(0, 0.046, r ? -0.071 : -0.01)
        wrist.addScaledVector(offset, grip)
      }
      wrist.x -= 0.067 * plant
      wrist.y -= 0.066 * plant
      const lower = this.aim(clavicle + 2, fore.position, wrist, upper)
      const brace = release * smooth((0.3 - wrist.y) / 0.18)
      this.hand(this.hands[sign < 0 ? 0 : 1], wrist, lower, { grip, plant, brace, air, studio: !r })
    }
    this.wind(r, reduce)
  }

  private wind(r: Run | undefined, reduce: boolean) {
    const wind = this.tee.morphTargetInfluences!
    if (!r || reduce || r.mode === 'title') {
      wind.fill(0)
      return
    }
    const strength = clamp(r.speed / topSpeed) ** 2 * (1 - 0.78 * r.duck) * (1 - smooth(r.fallTime / 0.35))
    const phase = r.s * 1.58 + r.clock * 3.7
    wind[0] = strength
    wind[1] = strength * Math.sin(phase)
    wind[2] = strength * Math.cos(phase)
  }
}
