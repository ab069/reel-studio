const fs = require('node:fs')
const path = require('node:path')
const { spawn } = require('node:child_process')
const { pipeline } = require('node:stream/promises')
const { once } = require('node:events')
const { createCanvas } = require('@napi-rs/canvas')
const { ffmpeg, run, verify } = require('./media.cjs')
const { plate, still, backgrounds } = require('../orbit/frames.cjs')
const { frame } = require('./scenes.cjs')
const { readBrief, writeJSON, subtitles } = require('./brief.cjs')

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
  const canvas = sheet.getContext('2d')
  for (let i = 0; i < 8; i++) {
    const t = ((i + 0.5) * b.duration) / 8
    if (file) still(file, panel, t)
    frame(panel, b, t, custom, !!file)
    canvas.drawImage(panel, (i % 4) * w, Math.floor(i / 4) * h, w, h)
  }
  fs.writeFileSync(path.join(folder, 'proof.png'), sheet.toBuffer('image/png'))
}

// A procedural bell score with a bass pluck on each caption. Duck the score under speech.
function score(b, folder) {
  const sr = 48000,
    n = b.duration * sr
  const pcm = Buffer.alloc(n * 2)
  const scale = [0, 4, 7, 12, 7, 4, 2, 9]
  const root = { orbit: 58, match: 62, count: 60, story: 55, puzzle: 57, explainer: 53 }[b.type]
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
    pcm.writeInt16LE(Math.round(5200 * (bell + bass) * fade), i * 2)
  }
  const voice = path.join(folder, 'voice.wav')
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
      '[0:a]volume=0.40[bed];[1:a]volume=1.25[vo];[bed][vo]amix=inputs=2:duration=first:dropout_transition=0[mix]',
      '-map',
      '[mix]',
    )
  }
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
  async function* frames() {
    const bg = b.type === 'orbit' && !custom ? backgrounds(folder, canvas, b, settings) : null
    try {
      for (let j = 0; j < b.duration * fps; j++) {
        const next = await bg?.next()
        if (next?.done) throw Error('Scene finished early.')
        frame(canvas, b, j / fps, custom, next?.value)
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
async function render(folder, quality, custom) {
  const b = readBrief(folder),
    settings = geometry(b, quality)
  proof(folder, custom)
  score(b, folder)
  const pending = fs.mkdtempSync(path.join(folder, '.building-'))
  writeJSON(path.join(pending, 'settings.json'), settings)
  writeJSON(path.join(pending, 'brief.json'), b)
  fs.copyFileSync(path.join(folder, 'proof.png'), path.join(pending, 'proof.png'))
  fs.writeFileSync(path.join(pending, 'captions.srt'), subtitles(b))
  fs.writeFileSync(
    path.join(pending, 'posting.txt'),
    [b.title, '', ...b.beats.map((x) => x.caption), ''].join('\n'),
  )
  await encode(folder, pending, b, settings, custom)
  writeJSON(path.join(pending, 'settings.json'), settings)
  console.log('Checking audio, picture and duration…')
  check(pending)
  const output = path.join(folder, quality + '-' + path.basename(pending).slice(-6))
  fs.renameSync(pending, output)
  return output
}
module.exports = { geometry, proof, score, render, check }
