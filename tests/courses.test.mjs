import test from 'node:test'
import assert from 'node:assert/strict'
import { courses, bestKey, courseById } from '../src/courses.ts'
import { Run, selectCourse, truck, ramp, road, traffic, finish, escapeLines, lineRadius } from '../src/run.ts'

test('the picker starts in London and keeps a stable order for all eight cities', () => {
  assert.deepEqual(courses.map(c => c.id), ['london', 'paris', 'sf', 'rio', 'sydney', 'tokyo', 'cape', 'shanghai'])
  assert.ok(courses.every((c, i) => !i || c.finish > courses[i - 1].finish))
  assert.equal(courseById(null).country, 'England')
  assert.equal(courseById('unknown').id, 'london')
  assert.equal(courseById('shanghai').landmark, 'Oriental Pearl Tower')
  assert.equal(bestKey(courseById('sf')), 'kickflip-gridlock-best')
})

test('each course has separate records, a ramp, a trailer and level junctions', () => {
  assert.equal(new Set(courses.map(bestKey)).size, courses.length)
  for (const c of courses) {
    selectCourse(c)
    assert.equal(c.junctions.length, c.crossings.length)
    assert.equal(c.junctions.length + 1, c.grades.length)
    assert.equal(c.streets.length, c.junctions.length)
    assert.equal(c.shops.length, 16)
    assert.ok(c.junctions.includes(ramp.lip + 10))
    assert.equal(traffic.filter(t => t.kind === 'semi' && t.meet === truck).length, 1)
    for (const s of c.junctions) assert.ok(Math.abs(road(s - 6) - road(s + 6)) < 0.001)
    assert.ok(Math.abs(road(finish + 18) - road(finish + 55)) < 0.001)
  }
})
test('all marked lanes are clear at full speed, including a quarter-second response to steering prompts', () => {
  for (const c of courses) {
    selectCourse(c)
    for (const { start, at, x } of escapeLines) {
      for (const offset of [-lineRadius, 0, lineRadius, null]) {
        const run = new Run()
        run.reset()
        run.s = start
        // Either hold the marked lane or start in the centre and react to each cue.
        run.x = offset === null ? 0 : x + offset
        run.push = 1
        const inputs = Array(30).fill(0)
        while (run.mode === 'ride' && run.s < at + 7) {
          inputs.push(offset === null ? run.crossingSteer ?? 0 : 0)
          run.step(1 / 120, inputs.shift(), false, true)
        }
        assert.equal(run.mode, 'ride', `${c.city} ${at} m, ${run.cause} at ${run.s} m`)
      }
    }
  }
})
for (const c of courses.filter(c => c.id !== 'sf')) {
  test(c.city + ' can be completed at both speeds with digital controls', () => {
    selectCourse(c)
    for (const fast of [false, true]) {
      const run = new Run()
      run.reset()
      for (let i = 0; i < 12000 && run.mode === 'ride'; i++) {
        const s = run.s
        const line = escapeLines.find(line => s >= line.start && s < line.at + 7)
        const aim = (s >= ramp.start - 32 && s < ramp.lip + 23) ? ramp.x : line?.x ?? 0
        const offset = aim - run.x - run.vx * 0.095
        run.step(1 / 120, Math.abs(offset) < 0.04 ? 0 : Math.sign(offset), s >= truck - 25 && s < truck + 6, fast)
      }
      assert.equal(run.mode, 'finish', run.cause + ' at ' + run.s + ', x ' + run.x + ', fast ' + fast)
      // The Sydney ramp threads a gap. The others pass over one car.
      const cars = c.id === 'sydney' ? 0 : 1
      assert.equal(run.jumpedCars, cars)
      assert.equal(run.score, c.finish * 5 + 2000 + cars * 500)
      assert.equal(run.save.cleared, c.junctions.length)
    }
  })
}
