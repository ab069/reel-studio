const fs = require('node:fs')
const path = require('node:path')
const { spawn } = require('node:child_process')
const { pipeline } = require('node:stream/promises')
const { once } = require('node:events')
const { createCanvas } = require('@napi-rs/canvas')
const { ffmpeg, run, verify } = require('./media.cjs')
const { plate, still, backgrounds } = require('../orbit/frames.cjs')
const { frame } = require('./scenes.cjs')
const { readBrief, writeJSON, subtitles, speakers } = require('./brief.cjs')
const { effect, voiceLevels, STEP } = require('./sound.cjs')

function geometry(b, quality) {
  const [short, long, fps] =
    {
      draft: [360, 640, 24],
      hd: [720, 1280, 30],
      full: [1080, 1920, 30],
      smooth: [1080, 1920, 60],
    }[quality] || []
  if (!fps) throw Error('Choose draft, hd, full or smooth.')
  const wide = b.format === 'wide'
  return { width: wide ? long : short, height: wide ? short : long, fps, duration: b.duration }
}
function proof(folder, custom) {
  const b = readBrief(folder),
    wide = b.format === 'wide'
  const [w, h] = wide ? [384, 216] : [216, 384]
  const file = b.type === 'orbit' && !custom && plate(folder, b)
  const sheet = createCanvas(w * 4, h * 2),
    panel = createCanvas(w * 2, h * 2)
  const canvas = sheet.getContext('2d'),
    levels = voiceLevels(folder)
  for (let i = 0; i < 8; i++) {
    const t = ((i + 0.5) * b.duration) / 8
    if (file) still(file, panel, t)
    frame(panel, b, t, custom, !!file, levels)
    canvas.drawImage(panel, (i % 4) * w, Math.floor(i / 4) * h, w, h)
  }
  fs.writeFileSync(path.join(folder, 'proof.png'), sheet.toBuffer('image/png'))
}

// A procedural bell score with a bass pluck on each caption, plus the timed effects.
// The bed drops to 40% just before speech and returns after it. The mix is levelled towards -16 LUFS; very short films can land one or two LU quieter.
function score(b, folder) {
  const sr = 48000,
    n = b.duration * sr
  const mix = new Float32Array(n)
  const levels = voiceLevels(folder)
  const near = (levels || []).map((_, i) => Math.max(...levels.slice(Math.max(0, i - 6), i + 4)))
  let duck = 1
  const scale = [0, 4, 7, 12, 7, 4, 2, 9]
  const root = { duo: 55, orbit: 58, match: 62, count: 60, story: 55, puzzle: 57, explainer: 53 }[b.type]
  let cue = 0
  for (let i = 0; i < n; i++) {
    const t = i / sr
    if (t >= b.beats[cue + 1]?.at) cue++
    const z = b.beats[cue + 1]?.at ?? b.duration,
      elapsed = t - b.beats[cue].at
    const beat = (z - b.beats[cue].at) / Math.max(2, Math.round((z - b.beats[cue].at) / 0.55))
    const k = Math.floor(elapsed / beat),
      u = elapsed - k * beat
    const f = 440 * 2 ** ((root + scale[(cue * 2 + k) % 8] - 69) / 12)
    const a = 2 * Math.PI * f * u
    const bell = (Math.sin(a) + 0.25 * Math.sin(2.01 * a)) * Math.exp(-6 * u)
    const bass = k === 0 ? 0.68 * Math.sin(0.5 * a) * Math.exp(-3 * u) : 0
    const fade = Math.min(1, u * 160, (beat - u) * 35, (b.duration - t) * 2)
    duck += ((near[Math.floor(t * STEP)] > 0.1 ? 0.4 : 1) - duck) * 0.0003
    mix[i] = 0.159 * (bell + bass) * fade * duck
  }
  for (const { at, sound } of b.sfx || []) {
    const wave = effect(sound, sr),
      start = Math.round(at * sr)
    for (let i = 0; i < wave.length && start + i < n; i++) mix[start + i] += wave[i]
  }
  const pcm = Buffer.alloc(n * 2)
  for (let i = 0; i < n; i++)
    pcm.writeInt16LE(Math.round(32767 * Math.max(-1, Math.min(1, mix[i]))), i * 2)
  const voice = path.join(folder, 'voice.wav')
  const level = 'loudnorm=I=-16:LRA=7:TP=-2'
  const args = ['-y', '-v', 'error', '-f', 's16le', '-ar', '48000', '-ac', '1', '-i', 'pipe:0']
  if (fs.existsSync(voice)) {
    require('./speech.cjs').checkVoice(voice, b.duration)
    args.push(
      '-protocol_whitelist',
      'file,pipe',
      '-f',
      'wav',
      '-i',
      voice,
      '-filter_complex',
      '[1:a]volume=1.25[vo];[0:a][vo]amix=inputs=2:duration=first:dropout_transition=0:normalize=0,' +
        level +
        '[mix]',
      '-map',
      '[mix]',
    )
  } else args.push('-af', level)
  args.push('-ar', '48000', '-ac', '2', path.join(folder, 'score.wav'))
  run(ffmpeg, args, { input: pcm })
}
async function encode(folder, output, b, settings, custom) {
  const { width, height, fps } = settings,
    canvas = createCanvas(width, height)
  const args = [
    '-y',
    '-v',
    'error',
    '-f',
    'rawvideo',
    '-pix_fmt',
    'rgba',
    '-s',
    width + 'x' + height,
    '-r',
    String(fps),
    '-i',
    'pipe:0',
    '-i',
    path.join(folder, 'score.wav'),
    '-c:v',
    'libx264',
    '-threads',
    '4',
    '-preset',
    'veryfast',
    '-crf',
    '17',
    '-pix_fmt',
    'yuv420p',
    '-vf',
    'scale=out_color_matrix=bt709:out_range=tv',
    '-colorspace',
    'bt709',
    '-color_primaries',
    'bt709',
    '-color_trc',
    'bt709',
    '-c:a',
    'aac',
    '-b:a',
    '192k',
    '-movflags',
    '+faststart',
    path.join(output, 'video.mp4'),
  ]
  const enc = spawn(ffmpeg, args, { windowsHide: true, stdio: ['pipe', 'ignore', 'inherit'] })
  const levels = voiceLevels(folder)
  async function* frames() {
    const bg = b.type === 'orbit' && !custom ? backgrounds(folder, canvas, b, settings) : null
    try {
      for (let j = 0; j < b.duration * fps; j++) {
        const next = await bg?.next()
        if (next?.done) throw Error('Scene finished early.')
        frame(canvas, b, j / fps, custom, next?.value, levels)
        if (j === Math.floor(0.14 * b.duration * fps))
          fs.writeFileSync(path.join(output, 'cover.png'), canvas.toBuffer('image/png'))
        if (j % (5 * fps) === 0)
          console.log('Drawing ' + j / fps + ' of ' + b.duration + ' seconds')
        yield Buffer.from(canvas.data())
      }
      if (bg) await bg.next()
    } finally {
      await bg?.return()
    }
  }
  const [[status]] = await Promise.all([once(enc, 'close'), pipeline(frames(), enc.stdin)])
  if (status !== 0) throw Error('Video encoder failed.')
}
function check(output) {
  const expected = JSON.parse(fs.readFileSync(path.join(output, 'settings.json'), 'utf8'))
  const result = verify(path.join(output, 'video.mp4'), expected, path.join(output, 'review.png'))
  writeJSON(path.join(output, 'checks.json'), result)
  return result
}
function posting(b) {
  const write = (what) => '[write: ' + what + ']'
  return [
    ['DRAFT CARD. Fill every [write] line. See docs/publishing.md.'],
    ['YOUTUBE TITLE', b.title],
    ['YOUTUBE DESCRIPTION', write('one or two sentences about this exact scene, then credits')],
    ['STUDIO TAGS', write('a few comma-separated search phrases and names')],
    ['YOUTUBE HASHTAGS', write('one to three')],
    ['FACEBOOK OPENING LINE', write('a short line that sounds natural aloud')],
    ['FACEBOOK CAPTION', write('one concrete observation, short hashtags, credits')],
    ['COVER', write('the frame time to use, and what it must not reveal')],
    ['SCRIPT', ...b.beats.map((x) => (x.who ? speakers[x.who] + ': ' : '') + x.caption)],
  ]
    .map((part) => part.join('\n'))
    .join('\n\n')
    .concat('\n')
}
async function render(folder, quality, custom) {
  const b = readBrief(folder),
    settings = geometry(b, quality)
  // Judge motion where the picture is. Orbit fills a wide frame but sits mid-frame in a tall one.
  if (b.format !== 'wide') settings.stage = [0.026, 0.244, 0.948, 0.466]
  else settings.stage = b.type === 'orbit' && !custom ? [0.2, 0.1, 0.6, 0.8] : [0.421, 0.087, 0.533, 0.83]
  proof(folder, custom)
  score(b, folder)
  const pending = fs.mkdtempSync(path.join(folder, '.building-'))
  writeJSON(path.join(pending, 'settings.json'), settings)
  writeJSON(path.join(pending, 'brief.json'), b)
  fs.copyFileSync(path.join(folder, 'proof.png'), path.join(pending, 'proof.png'))
  fs.writeFileSync(path.join(pending, 'captions.srt'), subtitles(b))
  // Your own posting.txt in the project folder wins over the blank card.
  const card = path.join(folder, 'posting.txt')
  if (fs.existsSync(card)) fs.copyFileSync(card, path.join(pending, 'posting.txt'))
  else fs.writeFileSync(path.join(pending, 'posting.txt'), posting(b))
  await encode(folder, pending, b, settings, custom)
  writeJSON(path.join(pending, 'settings.json'), settings)
  console.log('Checking audio, picture and duration…')
  check(pending)
  const output = path.join(folder, quality + '-' + path.basename(pending).slice(-6))
  fs.renameSync(pending, output)
  return output
}
module.exports = { geometry, proof, score, render, check, posting }
