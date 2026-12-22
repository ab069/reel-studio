const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { spawnSync } = require('node:child_process')
const { createCanvas } = require('@napi-rs/canvas')
const { draft, validate, subtitles, moods, isCookie } = require('../src/brief.cjs')
const { direct, POSES, REACT } = require('../src/direct.cjs')
const { stiffness, root } = require('../src/media.cjs')
const { effects, effect, voiceLevels, levelAt, chatter } = require('../src/sound.cjs')
const acting = require('../src/rigs/acting.cjs')

test('the first launch needs no installed packages to read the script module', () => {
  const code = "require('./src/brief.cjs');process.exit(Object.keys(require.cache).some(f=>f.includes('node_modules'))?1:0)"
  assert.equal(spawnSync(process.execPath, ['-e', code], { cwd: root }).status, 0)
})
test('speaker names set the voice and stay out of the caption', () => {
  const b = draft({ type: 'duo', lines: ['PIP: Hello there', 'Vale:Hi', 'Note: a plain line'] })
  assert.deepEqual(b.beats.map((x) => [x.who, x.caption]), [
    ['pip', 'Hello there'],
    ['vale', 'Hi'],
    [undefined, 'Note: a plain line'],
  ])
  assert.match(subtitles(b), /Pip: Hello there/)
  assert.throws(() => draft({ type: 'duo', lines: ['Pip: ', 'Vale: x'] }))
  assert.throws(() => validate({ ...b, beats: [{ ...b.beats[0], who: 'toString' }, b.beats[1]] }))
  assert.throws(() => validate({ ...b, sfx: [{ at: 1, sound: 'constructor' }] }))
  assert.throws(() => validate({ ...b, sfx: [{ at: b.duration, sound: 'pop' }] }))
})
test('a mood directs the line and stays out of the caption', () => {
  const b = draft({ type: 'duo', lines: ['Pip (Angry): Who took it?', 'vale ( sly ) : Not me', 'Hm (sad): plain'] })
  assert.deepEqual(b.beats.map((x) => [x.who, x.mood, x.caption]), [
    ['pip', 'angry', 'Who took it?'],
    ['vale', 'sly', 'Not me'],
    [undefined, undefined, 'Hm (sad): plain'],
  ])
  assert.deepEqual(b.sfx.map((x) => x.sound), ['thud', 'whoosh'])
  for (const bad of ['furious', '', 'toString']) assert.throws(() => draft({ type: 'duo', lines: ['Pip (' + bad + '): Hi', 'Vale: Hi'] }), /mood/)
  assert.throws(() => validate({ ...b, beats: [{ at: 0, caption: 'x', mood: 'sad' }, b.beats[1]] }), /mood/)
  const names = Object.keys(moods).sort()
  for (const table of [acting.FACES, POSES, REACT]) assert.deepEqual(Object.keys(table).sort(), names)
})
test('direction covers every line, stays in order and always cuts', () => {
  const lines = ['Narration first', 'Pip (sad): One', 'Pip (sad): Two', 'Vale: Three?', 'Pip (happy): Four']
  for (const duration of [8, 60]) {
    const b = draft({ type: 'duo', lines, duration })
    const { keys, shots } = direct(b)
    assert.equal(keys.pip[0][0], 0)
    assert.equal(keys.vale[0][0], 0)
    for (const rows of [keys.pip, keys.vale, shots])
      for (let i = 1; i < rows.length; i++) assert.ok(rows[i][0] > rows[i - 1][0])
    for (let i = 1; i < shots.length; i++) {
      assert.notEqual(shots[i][1], shots[i - 1][1])
      assert.ok(shots[i][0] - shots[i - 1][0] < 4)
    }
    for (const x of b.beats) assert.ok(shots.some(([at]) => at === x.at))
  }
})
test('only the original captions play the cookie scene', () => {
  assert.ok(isCookie(draft({ type: 'duo' }).beats))
  const mine = draft({ type: 'duo', lines: ['Pip (happy): Hello', 'Vale: Hi'] })
  assert.ok(!isCookie(mine.beats))
  assert.deepEqual(mine.sfx, undefined)
})
test('every face draws differently on both characters at each head turn', () => {
  const c = createCanvas(300, 380)
  for (const who of ['pip', 'vale'])
    for (const turn of [0, 1]) {
      const seen = new Set()
      const faces = Object.keys(acting(c.getContext('2d'), 1.2).FACES)
      for (const e of faces) {
        const g = c.getContext('2d')
        g.clearRect(0, 0, 300, 380)
        acting(g, 1.2).actor(who, [[0, { x: 150, y: 350, e, turn }]])
        seen.add(Buffer.from(c.data()).toString('latin1'))
      }
      assert.equal(seen.size, faces.length, who + turn)
    }
})
test('speech opens the mouth and a pose settles on its target', () => {
  const c = createCanvas(300, 380)
  const draw = (voice) => {
    const g = c.getContext('2d')
    g.clearRect(0, 0, 300, 380)
    acting(g, 1.2).actor('pip', [[0, { x: 150, y: 350 }]], voice)
    return Buffer.from(c.data())
  }
  assert.ok(!draw(0).equals(draw(0.9)))
  const end = acting.play([[0, { x: 10 }], [1, { x: 200, R: [90, -120] }]], 3)
  assert.equal(end.x, 200)
  assert.deepEqual(end.R, [90, -120])
  assert.equal(chatter({ at: 2, caption: 'Two words' }, 1.9), 0)
  assert.equal(chatter({ at: 2, caption: 'Two words' }, 3), 0)
  assert.ok(chatter({ at: 2, caption: 'Two words' }, 2.2) > 0.3)
})
test('mouth levels follow a recording, including a quiet one', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'reel voice '))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  assert.equal(voiceLevels(dir), null)
  // One second of silence, then one second of a quiet tone.
  const n = 32000,
    wav = Buffer.alloc(44 + n * 2)
  wav.write('RIFF', 0)
  wav.writeUInt32LE(36 + n * 2, 4)
  wav.write('WAVEfmt ', 8)
  wav.writeUInt32LE(16, 16)
  wav.writeUInt16LE(1, 20)
  wav.writeUInt16LE(1, 22)
  wav.writeUInt32LE(16000, 24)
  wav.writeUInt32LE(32000, 28)
  wav.writeUInt16LE(2, 32)
  wav.writeUInt16LE(16, 34)
  wav.write('data', 36)
  wav.writeUInt32LE(n * 2, 40)
  for (let i = 16000; i < n; i++) wav.writeInt16LE(Math.round(900 * Math.sin(i / 5)), 44 + i * 2)
  fs.writeFileSync(path.join(dir, 'voice.wav'), wav)
  const levels = voiceLevels(dir)
  assert.equal(levelAt(levels, 0.5), 0)
  assert.ok(levelAt(levels, 1.5) > 0.9)
  assert.equal(levelAt(levels, 99), 0)
})
test('effects stay finite, audible and below clipping', () => {
  for (const name of Object.keys(effects)) {
    const top = effect(name, 48000).reduce((m, v) => Math.max(m, Math.abs(v)), 0)
    assert.ok(top > 0.02 && top < 0.6, name + ' ' + top)
  }
})
test('stiffness flags bobbing and long shots but accepts new action', () => {
  const film = (at, n = 42) =>
    Array.from({ length: n }, (_, i) => {
      const f = new Uint8Array(72 * 128).fill(200),
        [y, x] = at(i)
      for (let r = y; r < y + 30; r++) f.fill(20, r * 72 + x, r * 72 + x + 24)
      return f
    })
  const bob = film((i) => [50 + (i % 4), 20])
  const act = film((i) => [10 + 2 * i, i])
  assert.match(stiffness(bob, true).join(), /stuck pose/)
  assert.deepEqual(stiffness(act, true), [])
  assert.match(stiffness([...act, ...act.toReversed()], true).join(), /held shot/)
})
test('starter action keeps its speed and cuts in any length or line count', () => {
  const { acts, scenes } = require('../src/scenes.cjs')
  for (const lines of [2, 4, 5])
    for (const duration of [8, 30]) {
      const b = draft({ type: 'story', duration, lines: Array(lines).fill('A line') })
      const start = acts(b, 0),
        later = acts(b, 1)
      assert.equal(start[0], 0)
      start.forEach((x, k) => assert.ok(Math.abs(later[k] - x - 1) < 1e-9 && Math.abs(x + (k * duration) / 4) < 0.01))
    }
  for (const name of ['story', 'match', 'count', 'puzzle']) {
    const { shots } = scenes[name]
    assert.deepEqual(shots[0].slice(0, 2), [0, 0])
    for (let i = 1; i < shots.length; i++) assert.ok(shots[i][0] * 100 + shots[i][1] > shots[i - 1][0] * 100 + shots[i - 1][1])
  }
})
