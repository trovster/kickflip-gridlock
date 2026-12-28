import test from 'node:test'
import assert from 'node:assert/strict'
import { courses, bestKey } from '../src/courses.ts'
import { Run, selectCourse, truck, ramp, road, traffic, finish, escapeLines } from '../src/run.ts'

test('each course has separate records, a ramp, a trailer and level junctions', () => {
  assert.equal(new Set(courses.map(bestKey)).size, 7)
  for (const c of courses) {
    selectCourse(c)
    assert.equal(c.junctions.length, c.crossings.length)
    assert.equal(c.junctions.length + 1, c.grades.length)
    assert.equal(c.streets.length, c.junctions.length)
    assert.ok(c.junctions.includes(ramp.lip + 10))
    assert.equal(traffic.filter(t => t.kind === 'semi' && t.meet === truck).length, 1)
    for (const s of c.junctions) assert.ok(Math.abs(road(s - 6) - road(s + 6)) < 0.001)
    assert.ok(Math.abs(road(finish + 18) - road(finish + 55)) < 0.001)
  }
})
for (const c of courses.slice(1)) {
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
      assert.equal(run.score, c.finish * 5 + 2000)
      assert.equal(run.save.cleared, c.junctions.length)
    }
  })
}
