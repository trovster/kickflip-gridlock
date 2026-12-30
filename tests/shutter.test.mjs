import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { Run } from '../src/run.ts'
import { modules } from './harness.mjs'

const { server, result: [{ Shutter }, { climates }] } = await modules(['shutter', 'climate'])
after(() => server.close())

// Run the camera and post-processing passes, recording the inputs sent to WebGL.
function setup(mobile = false) {
  const passes = []
  let target
  const renderer = {
    domElement: { width: 1024, height: 720 },
    extensions: { has: () => !mobile },
    getContext: () => ({ getInternalformatParameter: () => new Int32Array([4, 2]) }),
    setRenderTarget(value) { target = value },
    render(scene, camera) {
      camera.updateMatrixWorld()
      passes.push({ target, material: scene.material })
    },
  }
  const camera = new T.PerspectiveCamera(55, 1024 / 720, 0.075, 950)
  const sun = new T.DirectionalLight()
  sun.shadow.map = { depthTexture: new T.DepthTexture(1, 1) }
  const world = {
    renderer, camera, sun, scene: new T.Scene(), streetPlane: new T.Vector2(),
    rider: { body: new T.Group() }, reduce: { matches: false },
  }
  const run = new Run()
  run.reset()
  const shutter = new Shutter(renderer, mobile)
  shutter.configure(climates.london, false)
  function draw(dt = 1 / 60) {
    passes.length = 0
    run.rideTime += dt
    shutter.render(world, run)
    return passes.at(-1).material.uniforms
  }
  return { world, run, shutter, passes, draw }
}

test('blur reprojects the street through the previous camera and scales with frame time', () => {
  const { world: { camera }, run, draw } = setup()
  camera.position.set(0.5, -20, -90)
  camera.rotation.x = -0.32
  const street = new T.Vector3(3, -23, -104)
  assert.equal(draw().exposure.value, 0)
  const expected = street.clone().project(camera)
  camera.position.set(0.4, -20.1, -90.2)
  camera.rotation.y = 0.03
  const u = draw()
  const old = street.clone().sub(camera.position).applyMatrix4(u.previous.value)
  assert.ok(old.distanceTo(expected) < 1e-9)
  const fast = u.exposure.value
  assert.ok(fast > 0)
  assert.ok(Math.abs(draw(1 / 30).exposure.value * 2 - fast) < 1e-9)
  run.spinning = 0.3
  assert.ok(draw().exposure.value < fast)
})

test('camera cuts, countdown, reduced motion and viewport changes suppress blur', () => {
  const { world, run, draw } = setup()
  draw()
  for (const mode of ['paused', 'crash', 'rewind', 'finish', 'title']) {
    assert.ok(draw().exposure.value > 0)
    run.mode = mode
    assert.equal(draw().exposure.value, 0)
    run.mode = 'ride'
    assert.equal(draw().exposure.value, 0)
  }
  assert.equal(draw(0).exposure.value, 0)
  assert.ok(draw().exposure.value > 0)
  world.renderer.domElement.width = 393
  assert.equal(draw().exposure.value, 0)
  world.reduce.matches = true
  assert.equal(draw().exposure.value, 0)
  assert.equal(draw().exposure.value, 0)
})

test('the light pass uses street depth and real shadows before grading each city', () => {
  const { world, passes, shutter, draw } = setup(true)
  for (const climate of Object.values(climates)) {
    shutter.configure(climate, false)
    const u = draw()
    const street = passes[0], light = passes.at(-2), screen = passes.at(-1)
    assert.equal(street.target.texture.type, T.UnsignedByteType)
    assert.equal(light.material.uniforms.sceneDepth.value, street.target.depthTexture)
    assert.equal(light.material.uniforms.sunDepth.value, world.sun.shadow.map.depthTexture)
    assert.ok(light.target.width < street.target.width)
    assert.equal(u.air.value, light.target.texture)
    assert.equal(screen.target, null)
    assert.deepEqual(u.grade.value.toArray(), climate.grade)
    assert.ok(u.factors.value.y > 0)
    assert.equal(u.exposure.value, 0)
  }
})

test('only Tokyo blooms, with two halo sizes even after a resize and mode switch', () => {
  const { shutter, passes, draw, world } = setup()
  for (const comic of [false, true]) {
    shutter.configure(climates.tokyo, comic)
    const u = draw()
    assert.ok(u.bloom.value > 0)
    assert.equal(passes[1].material.uniforms.source.value, passes[0].target.texture)
    assert.equal(u.bloomNear.value, passes[2].target.texture)
    assert.equal(u.bloomWide.value, passes[3].target.texture)
    assert.ok(passes[2].target.width > passes[3].target.width)
    assert.ok(passes[2].target.width < passes[0].target.width)
    world.renderer.domElement.width = 390
    world.renderer.domElement.height = 844
    draw()
    assert.ok(passes[2].target.height > passes[2].target.width)
  }
  shutter.configure(climates.london, false)
  assert.equal(draw().bloom.value, 0)
  assert.equal(passes.length, 3)
})

test('cross traffic stays sharp through coasting speeds and blurs only at high speed', () => {
  const { run, draw, world } = setup()
  draw()
  run.s = 700
  assert.ok(run.speed * 3.6 > 64)
  assert.equal(draw().crossingBlur.value, 0)
  assert.ok(draw().exposure.value > 0)
  run.push = 0.4
  const halfway = draw().crossingBlur.value
  assert.ok(halfway > 0 && halfway < 1)
  run.push = 1
  assert.equal(draw().crossingBlur.value, 1)
  run.spinning = 0.4
  assert.equal(draw().crossingBlur.value, 0)
  run.spinning = 0
  world.reduce.matches = true
  assert.equal(draw().crossingBlur.value, 0)
})
