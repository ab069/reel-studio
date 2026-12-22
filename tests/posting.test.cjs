const test = require('node:test')
const assert = require('node:assert/strict')
const { problems } = require('../src/posting.cjs')
const { posting } = require('../src/render.cjs')
const { draft } = require('../src/brief.cjs')

test('the blank card fails and a filled card passes', () => {
  const blank = posting(draft({ type: 'story' }))
  assert.ok(problems(blank).some((p) => /\[write\]/.test(p)))
  const fill = ['A box comes back.\n\nMusic: made locally.', 'stick comedy, cat in a box', '#cartoon #cat', 'He posted it back.', 'Watch the lid. #cartoon', 'Frame at 1s.']
  let i = 0
  const card = blank.replace(/\[write:[^\]]*\]/g, () => fill[i++])
  assert.deepEqual(problems(card), [])
  assert.deepEqual(problems(card.replace(/\n/g, '\r\n')), [])
  assert.match(problems(card.replace('#cartoon #cat', '#a #b #c #d')).join(), /one to three/)
  assert.match(problems(card.replace('Special delivery', 'x'.repeat(101))).join(), /100/)
  assert.match(problems(card.replace('cat in a box', '#cat')).join(), /STUDIO TAGS/)
  assert.match(problems('').join(), /YOUTUBE TITLE is missing/)
})
