import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { Box3, Vector3, Matrix4 } from 'three'
import { modules } from './harness.mjs'
import { Run, selectCourse, traffic, truck } from '../src/run.ts'
import { courseById } from '../src/courses.ts'

selectCourse(courseById('sf'))

// Kinematics needs the real scene graph but no GL context or image pixels.
const graphics = {
  createRadialGradient: () => ({ addColorStop() {} }),
  fillRect() {},
}
globalThis.document = {
  createElement: () => ({ getContext: () => graphics }),
  createElementNS: () => ({ addEventListener() {}, removeEventListener() {} }),
}
const {
  server,
  result: [{ Skater }, { vehicle }, { selectCourse: selectModelCourse }],
} = await modules(['skater', 'vehicles', 'run'])
selectModelCourse(courseById('sf'))
after(() => {
  delete globalThis.document
  return server.close()
})
const skater = new Skater()
test('changing clothes preserves the preview stance and the skater returns to riding', () => {
  const model = new Skater()
  const gear = { tee: 'red', legs: 'shorts', helmet: 'green', deck: 'girl' }
  model.dress(gear)
  model.stand()
  model.dress({ ...gear, tee: 'blue', legs: 'chinos' })
  assert.equal(model.shirt.morphTargetInfluences[2], 1)
  const r = new Run()
  r.reset()
  model.pose(r, 0)
  assert.equal(model.shirt.morphTargetInfluences[2], 0)
  assert.equal(model.contact.visible, true)
})

test('the deck print follows the rounded edges without folding across the centre', () => {
  const { uv, position } = skater.deck.children[0].geometry.attributes
  assert.equal(uv.count, position.count)
  for (let i = 0; i < uv.count; i += 4) {
    assert.ok(uv.getX(i) > uv.getX(i + 1) && uv.getX(i + 3) > uv.getX(i + 2))
    assert.ok(uv.getY(i) > uv.getY(i + 3))
  }
})

function pose(r) {
  skater.pose(r, r.clock)
  skater.root.updateMatrixWorld()
  const box = new Box3().setFromObject(skater.body, true)
  assert.ok(box.min.toArray().concat(box.max.toArray()).every(Number.isFinite))
  return box
}
test('the rider clears the bottom of the trailer only when tucked', () => {
  const { position } = vehicle('semi', 1, true).geometry.attributes
  let clearance = Infinity
  for (let i = 0; i < position.count; i++) {
    if (Math.abs(position.getZ(i)) < 5.25) clearance = Math.min(clearance, position.getY(i))
  }
  const r = new Run()
  r.reset()
  r.s = truck - 7
  assert.ok(pose(r).max.y > clearance)
  for (let i = 0; i < 50; i++) r.step(1 / 120, 0, true)
  const tucked = pose(r)
  assert.ok(tucked.max.y < clearance)
  assert.ok(tucked.min.y > -0.025)
})
test('switching to nearby vehicle detail keeps the tyres grounded and the silhouette aligned', () => {
  const models = new Map(traffic.map(car => [car.kind + car.paint, car]))
  for (const [name, { kind, paint }] of models) {
    if (kind === 'semi') continue
    const [far, near] = [false, true].map(detail => new Box3().setFromObject(vehicle(kind, paint, detail), true))
    assert.ok(Math.abs(near.min.y) < 0.002 && Math.abs(far.min.y) < 0.025, name)
    assert.ok(far.min.distanceTo(near.min) < 0.08 && far.max.distanceTo(near.max) < 0.08, name)
  }
})
test('the deck flips underneath lifted shoes and returns to the stance', () => {
  const r = new Run()
  r.reset()
  const start = pose(r)
  r.jump()
  r.trick(0)
  for (let i = 0; i < 71; i++) r.step(1 / 120, 0, false)
  pose(r)
  const up = new Vector3(0, 1, 0).applyQuaternion(skater.deck.quaternion)
  assert.ok(up.y < -0.9)
  // Measure along the board's pre-flip normal. The raised nose can be
  // higher in world coordinates than the shoe over the tail.
  const local = new Matrix4().makeRotationX(-skater.deck.rotation.x).multiply(skater.body.matrixWorld.clone().invert())
  function localBounds(mesh) {
    const a = mesh.geometry.attributes.position,
      box = new Box3(),
      m = local.clone().multiply(mesh.matrixWorld)
    for (let i = 0; i < a.count; i++) box.expandByPoint(new Vector3().fromBufferAttribute(a, i).applyMatrix4(m))
    return box
  }
  const deck = localBounds(skater.deck)
  for (const leg of skater.limbs) {
    const shoe = localBounds(leg.foot)
    assert.ok(shoe.min.y > deck.max.y, [shoe.min.y, deck.max.y].join(' vs '))
  }
  for (let i = 0; i < 130; i++) r.step(1 / 120, 0, false)
  assert.equal(r.mode, 'ride')
  assert.equal(r.inAir, false)
  const end = pose(r)
  assert.ok(Math.abs(start.min.y - end.min.y) < 0.001)
  assert.ok(Math.abs(skater.deck.rotation.z) < 0.001)
})

test('turning rotates both the rider and the deck about the same axis', () => {
  const r = new Run()
  r.reset()
  r.jump()
  for (let i = 0; i < 50; i++) r.step(1 / 120, i === 0 ? 1 : 0, false)
  pose(r)
  const heading = new Vector3(0, 0, -1)
  const parts = [skater.deck, skater.head]
  const facing = parts.map(mesh => heading.clone().transformDirection(mesh.matrixWorld))
  r.spinDirection = 0
  pose(r)
  for (const [i, mesh] of parts.entries()) {
    const forward = heading.clone().transformDirection(mesh.matrixWorld)
    assert.ok(forward.dot(facing[i]) < -0.8)
  }
})

test('a wipeout rolls on the road, separates the board, and restores the stance on retry', () => {
  const r = new Run()
  r.reset()
  const start = pose(r)
  r.s = 51
  for (let i = 0; i < 30 && r.mode === 'ride'; i++) r.step(1 / 120, 0, false)
  assert.equal(r.mode, 'crash')
  for (const side of [1, -1]) {
    r.fallSide = side
    let rolled = false
    for (let i = 0; i <= 48; i++) {
      r.fallTime = i / 30
      skater.pose(r, 0)
      // Measure relative to the sloping street.
      skater.root.rotation.x = 0
      skater.root.updateMatrixWorld()
      const box = new Box3().setFromObject(skater.body, true)
      assert.ok(box.min.y > -0.035, 'road contact at ' + r.fallTime)
      if (i >= 15 && new Vector3(0, 0, 1).applyQuaternion(skater.shirt.quaternion).y < -0.9) rolled = true
      if (i > 41) assert.ok(box.max.y < 0.6)
    }
    assert.ok(rolled)
    assert.ok(skater.shirt.position.distanceTo(skater.deck.position) > 1.5)
  }
  r.reset(true)
  assert.ok(pose(r).equals(start))
  assert.equal(skater.skid.visible, false)
  assert.equal(skater.dust.group.visible, false)
})
