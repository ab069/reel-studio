const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const os = require('node:os')
const { createCanvas } = require('@napi-rs/canvas')
const { draft, types, validate, subtitles, catalog, writeJSON } = require('../src/brief.cjs')
const { frame } = require('../src/scenes.cjs')
const { geometry, render, check } = require('../src/render.cjs')
const { analyze, root } = require('../src/media.cjs')

test('every bundled style has guidance and attribution', () => {
  const dir = path.join(root, 'vendor/lumreels')
  assert.equal(catalog.length, 163)
  assert.match(fs.readFileSync(path.join(dir, 'LICENSE'), 'utf8'), /Lumtek/)
  for (const item of catalog)
    assert.ok(fs.existsSync(path.join(dir, 'templates/guidance', item.id + '.md')), item.id)
})
test('measurements inform format, colour and timing with explicit overrides', () => {
  const ref = { width: 1280, height: 720, change: 60, palette: ['#40b0f0'] }
  const b = draft({ type: 'match' }, [ref])
  assert.equal(b.format, 'wide')
  assert.equal(b.accent, ref.palette[0])
  assert.equal(b.duration, 10)
  const fixed = draft({ type: 'match', duration: 25, format: 'vertical' }, [ref])
  assert.equal(fixed.duration, 25)
  assert.equal(fixed.format, 'vertical')
})
test('reject invalid timelines before encoding and carry minutes in subtitles', () => {
  assert.throws(() => draft({ type: '__proto__' }))
  assert.throws(() => draft({ type: 'story', lines: ['x', ' '] }))
  assert.throws(() => draft({ type: 'story', duration: 'Infinity' }))
  assert.throws(() => draft({ type: 'count', format: 'panorama' }))
  const b = draft({ type: 'count', duration: 120 })
  assert.match(subtitles(b), /00:01:30,000 --> 00:02:00,000/)
  b.beats[2].at = 3
  assert.throws(() => validate(b))
})
for (const type of Object.keys(types))
  test(type + ' animations can seek and return to the same frame', () => {
    for (const format of ['vertical', 'wide']) {
      const b = draft({ type, format })
      const { width, height } = geometry(b, 'draft')
      const c = createCanvas(width, height)
      const draw = (t) => {
        frame(c, b, t)
        return Buffer.from(c.data())
      }
      const initial = draw(0.1)
      assert.ok(!draw(10).equals(initial))
      assert.ok(draw(0.1).equals(initial))
    }
  })
test('bad references stop a job before rendering', () => {
  assert.throws(() => analyze(__filename, 'unused.png'), /failed/)
})
test('encode, decode, sample, verify and detect incorrect metadata', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'reel test '))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  writeJSON(path.join(dir, 'brief.json'), draft({ type: 'story', duration: 8 }))
  const out = await render(dir, 'draft', require('../examples/scene.cjs'))
  const result = JSON.parse(fs.readFileSync(path.join(out, 'checks.json')))
  assert.equal(result.frames, 192)
  assert.equal(result.decoded, true)
  for (const name of [
    'video.mp4',
    'cover.png',
    'captions.srt',
    'posting.txt',
    'proof.png',
    'review.png',
  ])
    assert.ok(fs.statSync(path.join(out, name)).size > 0)
  const sample = analyze(path.join(out, 'video.mp4'), path.join(dir, 'sample.png'))
  assert.equal(sample.times.length, 8)
  assert.ok(sample.palette.length)
  const settings = path.join(out, 'settings.json')
  writeJSON(settings, { ...JSON.parse(fs.readFileSync(settings)), fps: 30 })
  assert.throws(() => check(out), /fps/)
})
