const fs = require('node:fs')
const path = require('node:path')
const { sin, exp, PI, abs, min, max } = Math
const STEP = 20 // voice levels per second

// Synthesized effects. Each takes seconds t, progress x and noise z, and returns about -1..1.
const tone = (f, t) => sin(2 * PI * f * t)
const effects = {
  pop: [0.16, (t, x) => tone(300 + 350 * x, t) * exp(-5 * x)],
  whoosh: [0.38, (t, x, z) => z * sin(PI * x) ** 2],
  boing: [0.6, (t, x) => sin(2 * PI * 200 * t + 9 * sin(38 * t) * exp(-3 * x)) * exp(-3 * x)],
  thud: [0.4, (t, x, z) => tone(62 + 40 * exp(-4 * x), t) * exp(-6 * x) + 0.2 * z * exp(-18 * x)],
  bell: [1.2, (t, x) => (tone(1046, t) + 0.5 * tone(1568, t)) * 0.7 * exp(-5 * x)],
  step: [0.12, (t, x, z) => tone(150, t) * exp(-9 * x) + 0.3 * z * exp(-9 * x)],
  click: [0.12, (t, x, z) => z * exp(-22 * x) + tone(900, t) * exp(-14 * x)],
}
const LOUD = { bell: 0.09, pop: 0.12, boing: 0.12, thud: 0.3, step: 0.14, click: 0.12, whoosh: 0.3 }
function effect(sound, sr) {
  const [seconds, wave] = effects[sound]
  const out = new Float32Array(Math.round(seconds * sr))
  let seed = 7,
    z = 0
  for (let i = 0; i < out.length; i++) {
    seed = (seed * 16807) % 2147483647
    z += 0.25 * ((seed / 2147483647) * 2 - 1 - z)
    const t = i / sr,
      x = i / out.length
    out[i] = wave(t, x, z * 2) * min(1, t * 250, (1 - x) * 10) * LOUD[sound]
  }
  return out
}

// Loudness of voice.wav over time, 0..1. Drives the mouths and lowers the music.
function voiceLevels(folder) {
  const file = path.join(folder, 'voice.wav')
  if (!fs.existsSync(file)) return null
  // Loaded here because go.cjs reads this module before the first install.
  const { run, ffmpeg } = require('./media.cjs')
  const pcm = run(
    ffmpeg,
    ['-v', 'error', '-protocol_whitelist', 'file,pipe', '-f', 'wav', '-i', file].concat(
      ['-ac', '1', '-ar', '16000', '-f', 's16le', 'pipe:1'],
    ),
    { maxBuffer: 64 * 1024 * 1024 },
  )
  const size = 16000 / STEP,
    levels = []
  for (let i = 0; i < pcm.length >> 1; i += size) {
    const end = min(i + size, pcm.length >> 1)
    let sum = 0
    for (let j = i; j < end; j++) sum += pcm.readInt16LE(j * 2) ** 2
    levels.push(Math.sqrt(sum / (end - i)))
  }
  // Scale to the loud syllables, so a quiet recording still opens the mouth.
  const loud = levels.filter((v) => v > 60).sort((a, b) => a - b)
  const top = loud[Math.floor(loud.length * 0.9)] || 1
  return levels.map((v) => (v > 60 ? min(1, v / top) : 0))
}
function levelAt(levels, t) {
  const j = max(0, t * STEP),
    i = Math.floor(j)
  return (levels[i] || 0) + ((levels[i + 1] || 0) - (levels[i] || 0)) * (j - i)
}
// Before a recording exists, move the mouth for about as long as the words would take.
function chatter(beat, t) {
  const u = t - beat.at
  const length = beat.caption.split(/\s+/).length * 0.3
  return u < 0 || u > length ? 0 : 0.35 + 0.5 * abs(sin(u * 11)) * abs(sin(u * 4.3 + 1))
}
module.exports = { effects, effect, voiceLevels, levelAt, chatter, STEP }
