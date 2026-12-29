import { test } from 'node:test'
import assert from 'node:assert/strict'
import { defaults, helmets, readGear } from '../src/gear.ts'

test('a new skater starts in a blue helmet, white tee and denim jeans', () => {
  assert.deepEqual(readGear(null), { tee: 'white', legs: 'jeans', helmet: 'blue', deck: 'hand' })
  const gear = { tee: 'mint', legs: 'shorts', helmet: 'green', deck: 'girl' }
  assert.deepEqual(readGear(JSON.stringify(gear)), gear)
})

test('an incomplete or damaged save keeps the valid items and fills in defaults', () => {
  for (const raw of ['null', '{', '', '[]']) assert.deepEqual(readGear(raw), defaults)
  assert.deepEqual(readGear('{"tee":"gold","helmet":"__proto__","deck":"toString","legs":["shorts"]}'), {
    ...defaults,
    tee: 'gold',
  })
})

test('the nine original helmet designs load and retired selections fall back to Cobalt', () => {
  assert.deepEqual(Object.values(helmets).map(([name]) => name), [
    'Cobalt', 'Grand Prix', 'Taxi', 'Superr', 'No. 73', 'Lightning', 'Coast', 'Midnight', 'Jade',
  ])
  const saved = { tee: 'red', legs: 'shorts', deck: 'girl' }
  for (const helmet of ['blue', 'lime', 'cobalt']) {
    assert.deepEqual(readGear(JSON.stringify({ ...saved, helmet })), { ...saved, helmet: 'blue' })
  }
})
