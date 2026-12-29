import test from 'node:test'
import assert from 'node:assert/strict'
import {
  Run, selectCourse, collision, traffic, position, doorAngle, escapeLines, lineRadius, junctions, truck, ramp, finish, road,
  extraSpeed, fallDuration, rewindDuration, wheelsDown, dropDuration, balanceLimit, christAir, backflip,
} from '../src/run.ts'
import { courseById } from '../src/courses.ts'

selectCourse(courseById('sf'))

const dt = 1 / 120
function ride(s = 0, x = 1.8) {
  const r = new Run()
  r.reset()
  r.s = s
  r.x = x
  return r
}

test('the drop starts from rest, pauses, and lands once before the race clock starts', () => {
  const r = new Run()
  const sounds = []
  r.sound = cue => sounds.push(cue)
  r.reset(false, true)
  assert.equal(r.speed, 0)
  r.step(wheelsDown - dt, 0, false)
  r.mode = 'paused'
  r.step(1, 0, false)
  assert.equal(r.dropTime, wheelsDown - dt)
  assert.deepEqual(sounds, [])
  r.mode = 'ride'
  r.step(2 * dt, 0, false)
  assert.deepEqual(sounds, ['land'])
  r.jump()
  assert.equal(r.inAir, false)
  while (r.dropTime + dt < dropDuration) r.step(dt, 1, true, true)
  assert.equal(r.s + r.score + r.clock, 0)
  assert.equal(r.push + r.duck + r.vx, 0)
  r.step(dt, 0, false)
  assert.equal(r.dropping, false)
  assert.equal(r.inAir, true)
  assert.ok(r.s > 0 && r.s < 0.1)
  assert.deepEqual(sounds, ['land', 'pop'])
})

function clearHill(forward) {
  const r = ride()
  let apex = 0
  for (let i = 0; i < 12000 && r.mode === 'ride'; i++) {
    const s = r.s
    const aim =
      s < 35
        ? 1.8
        : s < 100
          ? -1.28
          : s < 220
            ? 1.6
            : s < 280
              ? 0
              : s < 325
                ? 1.65
                : s < 515
                  ? 0
                  : s < 551
                    ? 4.84
                    : s < 619
                      ? 0
                      : s < 665
                        ? -4.99
                        : 0
    const error = aim - r.x - r.vx * 0.093
    if (r.big && r.progress > 0.09 && r.combo < 2) r.trick(0)
    r.step(dt, Math.abs(error) < 0.032 ? 0 : Math.sign(error), s > 396 && s < 429, forward)
    apex = Math.max(apex, r.y)
  }
  assert.equal(r.mode, 'finish', `${r.cause} at ${r.s}, x = ${r.x}`)
  assert.ok(apex > 4.5)
  assert.equal(r.cleared, junctions.length)
  assert.equal(r.tricks, 2)
  assert.equal(r.jumpedCars, 1)
  assert.equal(r.score, finish * 5 + 1000 + 1500 + 1000 + 500)
  assert.equal(r.crashes, 0)
  return r.clock
}
test('a clean run using only digital steering, two ramp tricks and a duck, at both speeds', () => {
  assert.ok(clearHill(true) < clearHill(false) - 6)
})
test('holding forward builds speed smoothly, releasing returns to coasting', () => {
  const r = ride()
  const start = r.speed
  r.step(dt, 0, false, true)
  assert.ok(r.speed > start && r.speed < start + 0.3)
  for (let i = 0; i < 120; i++) r.step(dt, 0, false, true)
  assert.ok(r.speed - ride(r.s).speed > extraSpeed * 0.95)
  assert.equal(r.inAir, false)
  for (let i = 0; i < 150; i++) r.step(dt, 0, false)
  assert.ok(r.speed - ride(r.s).speed < 0.25)
})
test('aerial turns follow steering, finish after release and work alongside a flip', () => {
  for (const sign of [-1, 1]) {
    const r = ride()
    r.jump()
    r.trick(sign)
    r.step(dt, sign, false)
    while (r.air < 0.41) r.step(dt, 0, false)
    assert.ok(r.slow && Math.abs(r.spinYaw + sign * Math.PI) < 0.08)
    while (r.air < 0.86) r.step(dt, 0, false)
    assert.equal(r.spinYaw, -sign * 2 * Math.PI)
    while (r.inAir) r.step(dt, 0, false)
    assert.equal(r.spinYaw, 0)
    assert.equal(r.tricks, 1)
  }
})
test('spinning cannot steer an ollie or a ramp jump into another lane', () => {
  for (const big of [false, true]) {
    const r = big ? ride(ramp.lip, ramp.x) : ride(0, 0)
    r.vx = 4
    r.jump(big)
    const lane = r.x
    for (let i = 0; r.inAir && i < 300; i++) {
      r.step(dt, i < 100 ? -1 : 1, false)
      assert.equal(r.x, lane)
      assert.equal(r.vx, 0)
    }
    assert.equal(r.inAir, false)
    r.step(dt, 1, false)
    assert.ok(r.x > lane)
  }
})

test('ramp presses work on the incline and in flight, scoring once on landing', () => {
  for (const down of [false, true]) {
    const r = ride(ramp.lip - 3, ramp.x)
    r.step(dt, 0, false)
    if (down) r.vertical(true)
    for (let i = 0; i < 40 && !r.big; i++) r.step(dt, 0, down)
    assert.ok(r.big)
    if (!down) r.vertical(false)
    assert.equal(r.move, down ? backflip : christAir)
    assert.equal(r.combo, 1)
    assert.ok(r.slow)
    for (let i = 0; i < 600 && r.inAir; i++) {
      assert.equal(r.points, 0)
      r.step(dt, 0, false)
    }
    assert.equal(r.tricks, 1)
    assert.equal(r.points, 1500 + 500 * r.jumpedCars)
    assert.equal(r.mode, 'ride')
  }
  const r = ride()
  r.jump()
  r.vertical(false)
  r.vertical(true)
  assert.equal(r.combo, 0)
})

test('a handstand stays up after release until the second Down press, then dismounts once', () => {
  const r = ride(0, 0)
  for (let i = 0; i < 40; i++) r.step(dt, 0, true)
  r.startHandstand()
  for (let i = 0; i < 145; i++) r.step(dt, 0, i < 90)
  assert.equal(r.invert, 1)
  assert.ok(r.handstand && r.duck < 0.01)
  assert.equal(r.points, 0)
  r.vertical(true)
  for (let i = 0; i < 65; i++) r.step(dt, 0, true)
  assert.equal(r.invert, 0)
  assert.ok(!r.handstand && r.duck < 0.01)
  assert.equal(r.tricks, 1)
  assert.equal(r.points, 500)
})

test('pausing freezes balance, holding too long bails and retry clears it', () => {
  const r = ride(0, 0)
  r.startHandstand()
  for (let i = 0; i < 120; i++) r.step(dt, 0, false)
  const before = r.balance
  r.mode = 'paused'
  r.step(5, 0, false)
  assert.equal(r.balance, before)
  r.mode = 'ride'
  for (let i = 0; i < 300; i++) r.step(dt, 0, false)
  assert.equal(r.mode, 'crash')
  assert.equal(r.cause, 'balance')
  assert.ok(r.falling && r.balance >= balanceLimit)
  assert.equal(r.crashes, 1)
  assert.equal(r.points, 0)
  r.reset(true)
  assert.ok(!r.handstand && !r.invert && !r.balance)
})
test('a collision plays out once with distance and points frozen until retry', () => {
  const r = ride(51)
  let bails = 0
  r.sound = cue => { if (cue === 'bail') bails++ }
  for (let i = 0; i < 30; i++) r.step(dt, 0, false, true)
  assert.ok(r.falling)
  const { s, x, score, clock } = r
  for (let i = 0; i < 300; i++) r.step(dt, 1, true, true)
  assert.deepEqual([r.s, r.x, r.score, r.clock], [s, x, score, clock])
  assert.equal(r.fallTime, fallDuration)
  assert.equal(r.falling, false)
  assert.equal(bails, 1)
  r.reset(true)
  assert.equal(r.fallTime + r.push + r.spinYaw, 0)
  assert.equal(r.crashes, 1)
})
test('rewind needs more than five active seconds, excluding the drop, pause and fall', () => {
  for (const ticks of [599, 600, 601]) {
    const r = new Run()
    r.reset(false, true)
    r.x = 0
    r.step(dropDuration, 0, false)
    r.mode = 'paused'
    r.step(6, 0, false)
    r.mode = 'ride'
    for (let i = 0; i < ticks - 1; i++) r.step(dt, 0, false)
    r.s = 51.65
    r.x = 1.8
    r.step(dt, 0, false)
    assert.ok(r.falling)
    assert.equal(r.canRewind, false)
    r.rewind()
    assert.equal(r.mode, 'crash')
    r.step(fallDuration, 0, false)
    assert.equal(r.canRewind, ticks > 600)
    r.rewind()
    assert.equal(r.mode, ticks > 600 ? 'rewind' : 'crash')
    r.reset(true)
    assert.equal(r.rideTime, 0)
    assert.equal(r.canRewind, false)
  }
})

test('rewind eases through the fall and actual slow-motion trick, then discards its points', () => {
  const r = ride(0, 0)
  const events = []
  r.sound = cue => events.push(cue)
  const trace = new Map()
  const pose = () => [r.s, r.x, r.vx, r.y, r.air, r.spinYaw, r.flip, r.points, r.clock, r.save.s]
  for (let i = 0; i < 1200 && r.mode === 'ride'; i++) {
    if (i === 370) {
      r.jump()
      r.trick(0)
    }
    trace.set(r.rideTime, pose())
    r.step(dt, r.inAir ? 1 : 0, false)
  }
  assert.equal(r.mode, 'crash')
  assert.equal(r.tricks, 1)
  assert.ok(r.clock < r.rideTime)
  const impact = r.rideTime
  r.step(fallDuration, 0, false)
  events.length = 0
  r.rewind()
  const progress = []
  let sawTrick = false
  let last = impact + fallDuration
  for (let i = 1; i < 100; i++) {
    r.step(rewindDuration / 100, -1, true, true)
    assert.equal(r.mode, 'rewind')
    const time = r.rideTime + r.fallTime
    assert.ok(time <= last)
    last = time
    if (i % 10 === 0) progress.push(r.rewindProgress)
    if (!r.fallTime) {
      assert.deepEqual(pose(), trace.get(r.rideTime))
      if (r.slow && r.spinDirection) sawTrick = true
    }
  }
  assert.ok(sawTrick)
  const middle = progress[4] - progress[3]
  assert.ok(middle > 3 * progress[0] && middle > 3 * (1 - progress[8]))
  r.step(0.02, 0, false)
  assert.equal(r.mode, 'ride')
  assert.ok(Math.abs(impact - r.rideTime - 4) < dt * 2)
  assert.equal(r.fallTime, 0)
  assert.equal(r.tricks + r.points, 0)
  assert.equal(r.crashes, 1)
  assert.deepEqual(events, [])
  r.jump()
  assert.deepEqual(events, ['pop'])
})

test('rewinding across a checkpoint restores the previous block and records a fresh path', () => {
  const r = ride()
  for (let i = 0; i < 1600 && r.mode === 'ride'; i++) {
    const error = (r.s < 35 ? 1.8 : r.s < 100 ? -1.28 : 4.9) - r.x - r.vx * 0.095
    r.step(dt, Math.abs(error) < 0.04 ? 0 : Math.sign(error), false)
  }
  r.step(fallDuration, 0, false)
  assert.equal(r.save.cleared, 1)
  r.rewind()
  r.step(rewindDuration, 0, false)
  assert.equal(r.save.s, 0)
  assert.equal(r.cleared, 0)
  assert.ok(r.x < 0 && r.s < junctions[0])
  // Take a different line on the same stretch and crash again.
  for (let i = 0; i < 800 && r.mode === 'ride'; i++) r.step(dt, 1, false)
  const impact = r.rideTime
  r.step(fallDuration, 0, false)
  assert.ok(r.canRewind)
  r.rewind()
  r.step(rewindDuration, 0, false)
  assert.equal(r.crashes, 2)
  assert.ok(Math.abs(impact - r.rideTime - 4) < dt * 2)
  assert.equal(r.save.s, 0)
  assert.equal(r.mode, 'ride')
})

test('tricks use air time, slow traffic too and award points only on landing', () => {
  const r = ride()
  r.trick(0)
  assert.equal(r.slow, false)
  r.jump()
  for (let i = 0; i < 14; i++) r.step(dt, 0, false)
  const before = r.s,
    car = traffic[0],
    prev = position(car, r.s)
  r.trick(1)
  r.trick(-1)
  assert.equal(r.move, 2)
  assert.equal(r.combo, 1)
  assert.equal(r.points, 0)
  r.step(dt, 0, false)
  assert.ok(r.s - before < 0.5 * dt * r.speed)
  assert.ok(Math.abs(position(car, r.s).at - prev.at - (r.s - before) * car.rate) < 1e-6)
  for (let i = 0; i < 180; i++) r.step(dt, 0, false)
  assert.equal(r.y, 0)
  assert.equal(r.tricks, 1)
  assert.equal(r.points, 500)
})
test('the full width of each yellow line is safe to hold through the crossing', () => {
  for (const { start, at, x } of escapeLines) {
    for (const offset of [-1, -0.5, 0, 0.5, 1]) {
      const r = ride(start, x + offset * lineRadius)
      while (r.mode === 'ride' && r.s < at + 7) r.step(dt, 0, false)
      assert.equal(r.mode, 'ride', `${r.cause} at ${r.s} on the line for ${at} m, x = ${r.x}`)
    }
  }
})
test('following the prompts leaves room for a quarter-second reaction time', () => {
  for (const { start, at } of escapeLines) {
    for (const delay of [0, 0.125, 0.25]) {
      const r = ride(start - 1, at === junctions[0] ? 1.8 : 0)
      const inputs = Array(Math.round(delay / dt)).fill(0)
      assert.equal(r.crossingSteer, undefined)
      while (r.mode === 'ride' && r.s < at + 7) {
        inputs.push(r.crossingSteer ?? 0)
        r.step(dt, inputs.shift(), false)
      }
      assert.equal(r.mode, 'ride', `${r.cause} at ${r.s} approaching ${at} m with ${delay}s delay`)
      assert.equal(r.crossingSteer, undefined)
    }
  }
})
test('the open door catches the kerb lane and can be jumped', () => {
  for (const car of traffic.filter((c) => c.door)) {
    assert.equal(doorAngle(car, car.meet - 19), 0)
    assert.ok(doorAngle(car, car.meet) > 1.3)
    const x = Math.sign(car.lane) * 5.6
    assert.equal(collision(car, car.meet, x, 0, 0), 'door')
    assert.equal(collision(car, car.meet, x, 1.7, 0), undefined)
    assert.equal(collision(car, car.meet, x * 0.6, 0, 0), undefined)
  }
})
test('the semi requires both clearance and the right line', () => {
  for (const [x, duck, expected] of [
    [1, false, 'truck'],
    [-6, true, 'wheels'],
    [1, true, 'ride'],
  ]) {
    const r = ride(truck - 7, x)
    for (let i = 0; i < 90; i++) r.step(dt, 0, duck)
    assert.equal(r.mode === 'crash' ? r.cause : r.mode, expected)
  }
})
test('a checkpoint restores only banked progress after a collision', () => {
  const r = ride(junctions[0] + 8)
  r.cleared = 1
  r.jumpedCars = 1
  r.closeCalls = 1
  r.points = 500
  for (let i = 0; i < 60; i++) r.step(dt, 0, false)
  const save = r.save
  assert.equal(save.cleared, 1)
  r.jumpedCars++
  r.closeCalls++
  r.points = 1750
  r.s = 132
  r.x = 5
  for (let i = 0; i < 30; i++) r.step(dt, 0, false)
  assert.equal(r.mode, 'crash')
  r.reset(true, true)
  assert.equal(r.dropping, false)
  assert.equal(r.s, save.s)
  assert.equal(r.points, 500)
  assert.equal(r.jumpedCars, 1)
  assert.equal(r.closeCalls, 1)
  assert.equal(r.crashes, 1)
  assert.equal(r.mode, 'ride')
  r.reset()
  assert.equal(r.points + r.s + r.crashes, 0)
})
test('all junctions are level and the street drops between them', () => {
  for (const j of junctions) {
    assert.ok(Math.abs(road(j - 6) - road(j + 6)) < 1e-6)
    assert.ok(road(j - 35) - road(j) > 3)
  }
})
test('missing the ramp puts the rider in crossing traffic', () => {
  const r = ride(ramp.start - 5, -4.8)
  for (let i = 0; i < 300; i++) r.step(dt, 0, false)
  assert.equal(r.mode, 'crash')
  assert.equal(r.cause, 'crossing')
})

test('a close door pass pays once after clearing the door, never on contact or from the middle', () => {
  const door = traffic.find(c => c.door)
  for (const [lane, expected, mode] of [[4.75, 250, 'ride'], [4, 0, 'ride'], [5.4, 0, 'crash']]) {
    const r = ride(door.meet - 3, Math.sign(door.lane) * lane)
    for (let i = 0; i < 55; i++) {
      r.step(dt, 0, false)
      if (r.s <= door.meet + 1) assert.equal(r.points, 0)
    }
    assert.equal(r.mode, mode)
    assert.equal(r.points, expected)
    assert.equal(r.closeCalls, expected ? 1 : 0)
  }
})

test('a roof must be cleared and the jump landed before collecting the car bonus', () => {
  for (const [lane, expected] of [[-5, 500], [-3.7, 0]]) {
    const r = ride(3.6, lane)
    r.jump()
    for (let i = 0; i < 120; i++) {
      r.step(dt, 0, false)
      if (r.inAir) assert.equal(r.points, 0)
    }
    assert.equal(r.mode, 'ride')
    assert.equal(r.jumpedCars, expected ? 1 : 0)
    assert.equal(r.points, expected)
    r.reset(true)
    assert.equal(r.jumpedCars + r.points, 0)
  }
})

test('a jump that clips the far end of a car earns no bonus on retry', () => {
  const r = ride(1.5, -5)
  r.jump()
  for (let i = 0; i < 120 && r.mode === 'ride'; i++) r.step(dt, 0, false)
  assert.equal(r.mode, 'crash')
  assert.equal(r.cause, 'car')
  assert.ok(r.s > 9, 'passed the centre of the coupe before impact')
  assert.equal(r.jumpedCars + r.points, 0)
  r.reset(true)
  r.x = 0
  for (let i = 0; i < 120; i++) r.step(dt, 0, false)
  assert.equal(r.jumpedCars + r.points, 0)
})
