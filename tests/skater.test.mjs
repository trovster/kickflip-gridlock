import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { Box3, Vector3, Matrix4, NoBlending, Scene } from 'three'
import { readFileSync } from 'node:fs'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import { modules } from './harness.mjs'
import { Run, selectCourse, traffic, truck, wheelsDown, dropDuration, ramp, fallDuration, rewindDuration } from '../src/run.ts'
import { defaults, tees } from '../src/gear.ts'
import { courseById } from '../src/courses.ts'

selectCourse(courseById('sf'))

// Kinematics needs the real scene graph but no GL context or image pixels.
const graphics = {
  createRadialGradient: () => ({ addColorStop() {} }),
  fillRect() {},
  createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
  putImageData() {},
}
globalThis.document = {
  createElement: () => ({ getContext: () => graphics }),
  createElementNS: () => ({ addEventListener() {}, removeEventListener() {} }),
}
const {
  server,
  result: [{ Skater }, { vehicle }, { selectCourse: selectModelCourse }, { Studio }, { comicMaterials }, { impactBursts }, { StreetTraffic }],
} = await modules(['skater', 'vehicles', 'run', 'studio', 'atmosphere', 'impact', 'traffic'])
selectModelCourse(courseById('sf'))
after(() => {
  delete globalThis.document
  delete globalThis.self
  delete globalThis.createImageBitmap
  return server.close()
})
// Decode the shipped geometry and weights, stubbing only image decoding.
globalThis.self = globalThis
globalThis.createImageBitmap = async () => ({ width: 1, height: 1 })
const bytes = readFileSync(new URL('../public/assets/skater.glb', import.meta.url))
const { scene } = await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, '')
const skater = new Skater(clone(scene))
test('studio camera orbits and zooms while the rider stays in place holding the deck', t => {
  globalThis.ResizeObserver = class { observe() {} }
  t.after(() => { delete globalThis.ResizeObserver })
  const rider = new Skater(clone(scene))
  let camera
  const renderer = {
    domElement: { clientWidth: 1200, clientHeight: 700 },
    setViewport() {},
    render(scene, view) { camera = view },
  }
  const world = { rider, renderer, scene: new Scene(), reduce: { matches: false } }
  const frame = { getBoundingClientRect: () => ({ top: 0, left: 0, bottom: 700, width: 600, height: 700 }) }
  const studio = new Studio(world, { ...frame, parentElement: frame })
  studio.open()
  studio.focus('outfit')
  studio.draw(1)
  const start = camera.position.clone()
  const angle = camera.quaternion.clone()
  const deck = rider.deck.getWorldPosition(new Vector3())
  studio.focus('helmet')
  studio.draw(0.25)
  const midway = camera.position.clone()
  assert.ok(camera.quaternion.angleTo(angle) > 0.1)
  assert.ok(midway.z < start.z)
  studio.draw(1)
  assert.ok(camera.position.z < midway.z)
  studio.focus('deck')
  studio.draw(0.2)
  const interrupted = camera.position.clone()
  studio.focus('outfit')
  studio.draw(0)
  assert.ok(camera.position.equals(interrupted))
  world.reduce.matches = true
  studio.focus('deck')
  studio.draw(0)
  assert.ok(camera.position.y < 0.8)
  studio.turn(Math.PI / 2, true)
  studio.draw(0)
  assert.ok(rider.body.children.every(part => part.visible))
  assert.ok(rider.deck.getWorldPosition(new Vector3()).equals(deck))
  studio.close()
  assert.equal(rider.root.parent, world.scene)
})

test('the deck leaves the hand, lands wheels first and meets both shoes without crossing the street surface', () => {
  const model = new Skater(clone(scene))
  const r = new Run()
  function gripDistance() {
    const hand = model.limbs[0].fore.localToWorld(new Vector3(0, 1, 0))
    const tip = model.deck.localToWorld(new Vector3(0, 0.025, 0.478))
    return hand.distanceTo(tip)
  }
  model.stand()
  assert.ok(gripDistance() < 0.01)
  model.pose(r, 0)
  assert.ok(gripDistance() < 0.01)
  const held = model.deck.quaternion.clone()
  r.reset(false, true)
  for (let i = 0; i <= 92; i++) {
    r.dropTime = i / 100
    model.pose(r, 0)
    model.root.rotation.x = 0
    model.root.updateMatrixWorld()
    const board = new Box3().setFromObject(model.deck, true)
    assert.ok(board.min.y >= -0.001, 'below grade at ' + r.dropTime)
    if (i === 0) assert.ok(held.angleTo(model.deck.quaternion) < 0.001)
    if (r.dropTime <= 0.23) assert.ok(gripDistance() < 0.01)
    if (i === 40) {
      assert.ok(gripDistance() > 0.15)
      assert.ok(board.min.y > 0.1)
    }
    if (r.dropTime === wheelsDown) assert.ok(board.min.y < 0.005)
    if (r.dropTime >= 0.8) {
      for (const limb of model.limbs) assert.ok(Math.abs(limb.foot.position.y - model.deck.position.y) < 0.005)
    }
  }
  assert.equal(r.dropTime, dropDuration)
  assert.ok(model.rig.tee.morphTargetInfluences[0] > 0)
})
test('changing clothes preserves the preview stance and the skater returns to riding', () => {
  const model = new Skater(clone(scene))
  const gear = { tee: 'red', legs: 'shorts', helmet: 'green', deck: 'girl' }
  model.dress(gear)
  model.stand()
  const { tee, shorts, jeans, calves } = model.rig
  assert.ok(shorts.visible && calves.visible && !jeans.visible)
  const shirt = tee.material.color.clone()
  const wrist = tee.skeleton.getBoneByName('hand_l')
  const grip = wrist.position.clone()
  model.dress({ ...gear, tee: 'blue', legs: 'chinos' })
  assert.ok(!shorts.visible && !calves.visible && jeans.visible)
  assert.ok(!shirt.equals(tee.material.color))
  assert.ok(wrist.position.equals(grip))
  assert.ok(tee.morphTargetInfluences.every(v => v === 0))
  const r = new Run()
  r.reset()
  model.pose(r, 0)
  assert.ok(wrist.position.distanceTo(grip) > 0.1)
  assert.equal(model.contact.visible, true)
})

test('all T-shirt colours are plain and retain the knitted folds', () => {
  const rider = new Skater(clone(scene))
  const fabric = rider.rig.tee.material
  const colours = new Set()
  for (const tee of Object.keys(tees)) {
    rider.dress({ ...defaults, tee })
    assert.equal(fabric.map, null)
    assert.ok(fabric.normalMap)
    colours.add(fabric.color.getHex())
  }
  assert.equal(colours.size, Object.keys(tees).length)
})

test('the fitted helmet follows the head and keeps its straps when the design changes', () => {
  const rider = new Skater(clone(scene))
  const shell = rider.head.getObjectByName('HelmetShell')
  const straps = rider.head.getObjectByName('HelmetStraps')
  const trim = rider.head.getObjectByName('HelmetTrim')
  const { uv, uv1, position } = shell.geometry.attributes
  assert.equal(uv1.count, position.count)
  assert.equal(uv.count, position.count)
  assert.ok(shell.material.normalMap)
  rider.dress(defaults)
  rider.stand()
  const webbing = straps.material.color.clone()
  rider.dress({ ...defaults, helmet: 'green' })
  assert.ok(webbing.equals(straps.material.color))
  assert.equal(shell.material.normalMap.channel, 0)

  const r = new Run()
  r.reset()
  r.duck = 1
  rider.pose(r, 0)
  rider.root.updateMatrixWorld()
  for (const part of [shell, straps, trim]) assert.ok(part.matrixWorld.equals(rider.head.matrixWorld))
})

test('the same skin bends the shirt, legs and shoes across all four bottoms', () => {
  const model = new Skater(clone(scene))
  const { tee, jeans, shorts, calves } = model.rig
  const bones = tee.skeleton.bones
  const shoes = model.rig.model.getObjectByName('Shoes')
  assert.ok(bones.length === 54 && bones.some(b => b.name === 'thumb_03_l'))
  for (const garment of [jeans, shorts, calves, shoes]) {
    assert.ok(garment.skeleton.bones.every((b, i) => b === bones[i]))
  }
  const r = new Run()
  r.reset()
  for (const legs of ['jeans', 'chinos', 'shorts', 'denim']) {
    model.dress({ tee: 'mint', legs, helmet: 'blue', deck: 'girl' })
    const short = legs === 'denim' || legs === 'shorts'
    assert.equal(shorts.visible, short)
    assert.equal(calves.visible, short)
    assert.equal(jeans.visible, !short)
    const pants = short ? shorts : jeans
    model.stand()
    model.root.updateMatrixWorld()
    const shirt = new Box3().setFromObject(tee, true)
    const trousers = new Box3().setFromObject(pants, true)
    assert.ok(trousers.max.y > shirt.min.y + 0.05)
    assert.ok(Math.abs(new Box3().setFromObject(shoes, true).min.y) < 0.01)
    if (short) {
      const shins = new Box3().setFromObject(calves, true)
      assert.ok(shins.max.y > trousers.min.y && shins.min.y < 0.2)
    }
    model.pose(r, 0)
    model.root.updateMatrixWorld()
    assert.ok(new Box3().setFromObject(tee, true).max.y < shirt.max.y - 0.04)
  }
})

test('wind lifts the hem and sleeves as speed increases, leaving the collar anchored', () => {
  const model = new Skater(clone(scene))
  const { tee } = model.rig
  const { position } = tee.geometry.attributes
  const r = new Run()
  r.reset()
  function displacement() {
    model.pose(r, r.clock)
    model.root.updateMatrixWorld()
    const windy = Array.from({ length: position.count }, (_, i) => tee.getVertexPosition(i, new Vector3()))
    model.pose(r, r.clock, true)
    model.root.updateMatrixWorld()
    assert.ok(tee.morphTargetInfluences.every(v => v === 0))
    let hem = 0, sleeve = 0
    for (let i = 0; i < position.count; i++) {
      const distance = windy[i].distanceTo(tee.getVertexPosition(i, new Vector3()))
      if (position.getY(i) < 0.13) hem = Math.max(hem, distance)
      if (Math.abs(position.getX(i)) > 0.28) sleeve = Math.max(sleeve, distance)
      if (position.getY(i) > 0.63 && Math.abs(position.getX(i)) < 0.12) assert.ok(distance < 1e-6)
    }
    return { hem, sleeve }
  }
  const slow = displacement()
  r.s = 480
  r.push = 1
  const fast = displacement()
  assert.ok(fast.hem > 2 * slow.hem && fast.hem > 0.025)
  assert.ok(fast.sleeve > 2 * slow.sleeve)
  model.pose(r, 0)
  const wave = [...tee.morphTargetInfluences]
  model.pose(r, 1)
  assert.deepEqual(tee.morphTargetInfluences, wave, 'a paused simulation holds the fabric still')
  r.s += 0.5
  model.pose(r, 1)
  assert.notDeepEqual(tee.morphTargetInfluences, wave)
  model.stand()
  assert.ok(tee.morphTargetInfluences.every(v => v === 0))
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
test('a rider lying feet first clears the trailer with their back flat on the deck', () => {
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
  assert.ok(Math.abs(skater.head.position.y - skater.shirt.position.y) < 0.12)
  assert.ok(skater.limbs.every(limb => skater.head.position.z - limb.foot.position.z > 1.4))
  assert.ok(tucked.max.y < clearance)
  assert.ok(tucked.min.y > -0.025)
})
test('both palms plant over the trucks and the shoes lift above the inverted rider', () => {
  const r = new Run()
  r.reset()
  r.startHandstand()
  for (let i = 0; i < 120; i++) r.step(1 / 120, 0, false)
  pose(r)
  const skin = skater.rig.model.getObjectByName('Body')
  const local = skater.deck.matrixWorld.clone().invert().multiply(skin.matrixWorld)
  const { skinIndex } = skin.geometry.attributes
  for (const { sign, foot } of skater.limbs) {
    const hand = 'hand_' + (sign < 0 ? 'l' : 'r')
    const palm = new Box3()
    for (let i = 0; i < skinIndex.count; i++) {
      if (skin.skeleton.bones[skinIndex.getX(i)].name === hand)
        palm.expandByPoint(skin.getVertexPosition(i, new Vector3()).applyMatrix4(local))
    }
    assert.ok(Math.abs(palm.min.y) < 0.01)
    assert.ok(palm.min.x < 0 && palm.max.x > 0)
    assert.ok(Math.abs(palm.getCenter(new Vector3()).z - 0.236 * sign) < 0.04)
    assert.ok(foot.position.y > skater.shirt.position.y + 0.7)
  }
  assert.ok(skater.head.position.y < skater.shirt.position.y)
})

test('a Christ Air holds the deck beside the skater and a backflip inverts the entire rig', () => {
  for (const down of [false, true]) {
    const r = new Run()
    r.reset()
    r.s = ramp.lip
    r.x = ramp.x
    r.jump(true)
    r.vertical(down)
    for (let i = 0; i < 145; i++) r.step(1 / 120, 0, false)
    pose(r)
    if (down) {
      const up = new Vector3(0, 1, 0).applyQuaternion(skater.body.quaternion)
      assert.ok(up.y < -0.99)
      assert.ok(skater.deck.getWorldPosition(new Vector3()).y > skater.head.getWorldPosition(new Vector3()).y)
    } else {
      const wrists = skater.limbs.map(limb => new Vector3(0, 1, 0).applyMatrix4(limb.fore.matrix))
      const grip = new Vector3(0, 0.03, 0.45).applyMatrix4(skater.deck.matrix)
      assert.ok(wrists[0].distanceTo(grip) < 0.02)
      assert.ok(wrists[0].distanceTo(wrists[1]) > 1.55)
      assert.ok(skater.deck.position.x < -0.6)
    }
  }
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
test('only crossing vehicles write the sharp silhouette mask in either style', () => {
  for (const comic of [false, true]) {
    const street = new StreetTraffic(new Scene(), comic)
    street.update(71, 1, 0)
    for (const { car, model } of street.entries) {
      assert.equal(model.material.transparent, false)
      assert.equal(model.material.opacity, car.cross ? 0 : 1)
      assert.equal(model.material.blending === NoBlending, !!car.cross)
    }
    assert.equal(street.reflections, undefined)
  }
})

test('Tokyo lamp streaks move with their car, change colour with heading and disappear with it', t => {
  selectModelCourse(courseById('tokyo'))
  t.after(() => selectModelCourse(courseById('sf')))
  const scene = new Scene()
  const street = new StreetTraffic(scene)
  const car = street.entries.find(e => e.car.kind === 'van' && !e.car.cross)
  for (const entry of street.entries) entry.g.visible = entry === car
  const { geometry } = scene.children.find(node => node.isMesh)
  const { position, color } = geometry.attributes
  const eye = new Vector3(0, 3, 0)
  car.g.position.set(1, 0, -20)
  street.reflections(eye)
  assert.ok(geometry.drawRange.count > 0)
  assert.ok(color.getX(0) > color.getZ(0))
  const start = position.getX(0)
  car.g.position.x += 2
  street.reflections(eye)
  assert.ok(Math.abs(position.getX(0) - start - 2) < 1e-5)
  car.g.rotation.y = Math.PI
  street.reflections(eye)
  assert.ok(color.getZ(0) > color.getX(0))
  car.g.visible = false
  street.reflections(eye)
  assert.equal(geometry.drawRange.count, 0)
})

test('comic mode reduces traffic geometry and restores the same rider when switched off', () => {
  const rider = new Skater(clone(scene))
  const detailed = vehicle('coupe', 1, true)
  const comic = vehicle('coupe', 1, true, true)
  assert.ok(comic.geometry.index.count < detailed.geometry.index.count)
  const bounds = new Box3().setFromObject(detailed)
  const simple = new Box3().setFromObject(comic)
  assert.ok(bounds.min.distanceTo(simple.min) < 0.08 && bounds.max.distanceTo(simple.max) < 0.08)
  const street = new Scene()
  street.add(rider.root, comic)
  const tee = rider.rig.model.getObjectByName('Tee').material
  const normalMap = tee.normalMap
  for (const enabled of [false, true, false]) {
    comicMaterials(street, enabled)
    assert.equal(tee.flatShading, enabled)
    assert.equal(comic.material.flatShading, enabled)
    assert.equal(tee.normalMap, normalMap)
  }
})

test('comic bursts follow the collision and landing in both directions', t => {
  globalThis.Image = class {}
  t.after(() => { delete globalThis.Image })
  const layer = {
    style: { setProperty() {} },
    append(...images) { this.images = images },
  }
  const impact = impactBursts(layer)
  const r = new Run()
  r.mode = 'crash'
  const visible = (time, reduce = false) => {
    r.fallTime = time
    impact.draw(r, reduce)
    return layer.hidden ? [] : layer.images.filter(image => !image.hidden).map(image => image.alt)
  }
  assert.deepEqual(visible(0.2), ['Bang!'])
  assert.deepEqual(visible(r.groundImpact + 0.2), ['Crash!'])
  assert.deepEqual(visible(fallDuration), [])
  r.mode = 'rewind'
  assert.deepEqual(visible(r.groundImpact + 0.2), ['Crash!'])
  assert.deepEqual(visible(0.2), ['Bang!'])
  assert.deepEqual(visible(0), [])
  r.mode = 'crash'
  r.cause = 'balance'
  assert.deepEqual(visible(0.2), [])
  assert.deepEqual(visible(r.groundImpact + 0.2), ['Crash!'])
  assert.deepEqual(visible(r.groundImpact + 0.2, true), [])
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
    for (let i = 0; i < a.count; i++) box.expandByPoint(mesh.getVertexPosition(i, new Vector3()).applyMatrix4(m))
    return box
  }
  const deck = localBounds(skater.deck)
  const shoes = localBounds(skater.rig.model.getObjectByName('Shoes'))
  assert.ok(shoes.min.y > deck.max.y, [shoes.min.y, deck.max.y].join(' vs '))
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

test('rewind retraces the wipeout and puts the rider back on the board before an ollie', () => {
  const r = new Run()
  r.reset()
  r.x = 0
  const takeoff = 212 / 120
  for (let i = 0; i < 1200 && r.mode === 'ride'; i++) {
    if (i === 212) r.jump()
    r.step(1 / 120, 0, false)
  }
  const impact = r.rideTime
  const forward = Object.assign(new Run(), r)
  r.step(fallDuration, 0, false)
  r.rewind()
  r.step(0.4, 0, false)
  assert.equal(r.mode, 'rewind')
  forward.step(r.fallTime, 0, false)
  pose(forward)
  const parts = [skater.head, skater.shirt, skater.deck]
  const falling = parts.map(part => part.matrixWorld.clone())
  pose(r)
  assert.ok(parts.every((part, i) => part.matrixWorld.equals(falling[i])))
  assert.ok(skater.dust.group.visible && skater.skid.visible)

  r.step(rewindDuration, 0, false)
  pose(r)
  assert.equal(r.mode, 'ride')
  assert.ok(impact - 4 > takeoff && r.rideTime < takeoff && r.rideTime >= impact - 5)
  assert.equal(r.inAir, false)
  assert.equal(skater.skid.visible, false)
  assert.equal(skater.dust.group.visible, false)
})
