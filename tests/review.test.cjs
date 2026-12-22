const test = require('node:test')
const assert = require('node:assert/strict')
const { normalize, prompt } = require('../src/review.cjs')

test('normalize keeps well-formed findings, clamps times and derives the verdict', () => {
  const out = normalize(
    {
      findings: [
        { t: 99, severity: 'fail', issue: 'caption missing', fix: 'add it' },
        { t: -3, severity: 'maybe', issue: 'drift', fix: '' },
        { severity: 'fail' },
      ],
    },
    12,
  )
  assert.equal(out.verdict, 'fail')
  assert.deepEqual(out.findings, [
    { t: 12, severity: 'fail', issue: 'caption missing', fix: 'add it' },
    { t: 0, severity: 'warn', issue: 'drift', fix: '' },
  ])
})
test('normalize passes an empty or malformed review', () => {
  assert.deepEqual(normalize({ findings: [] }, 10), { verdict: 'pass', findings: [] })
  assert.deepEqual(normalize('nope', 10), { verdict: 'pass', findings: [] })
})
test('prompt carries the captions and the target duration', () => {
  const text = prompt({ title: 'T', type: 'story', duration: 16, format: 'vertical', lines: ['One', 'Two'] })
  assert.match(text, /16 seconds/)
  assert.match(text, /1\. One\n2\. Two/)
})
