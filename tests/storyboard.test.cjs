const test = require('node:test')
const assert = require('node:assert/strict')
const { storyboard } = require('../src/storyboard.cjs')

const board = {
  model: 'owner/video-model',
  unitPrice: 0.5,
  maxCost: 2,
  style: 'Painterly anime, warm light',
  shots: [{ prompt: 'a rider crosses a bridge' }, { prompt: 'the rider looks back' }],
}

test('builds one plan per shot and sums the cost', () => {
  const b = storyboard(board)
  assert.equal(b.shots, 2)
  assert.equal(b.total, 1)
  assert.match(b.plans[0].prompt, /^Painterly anime, warm light\. a rider/)
})

test('refuses a storyboard over the cap, empty shots and missing prompts', () => {
  assert.throws(() => storyboard({ ...board, maxCost: 0.9 }), /above maxCost/)
  assert.throws(() => storyboard({ ...board, shots: [] }), /1–40/)
  assert.throws(() => storyboard({ ...board, shots: [{ prompt: ' ' }] }), /needs a prompt/)
})
