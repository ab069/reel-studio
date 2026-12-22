const fs = require('node:fs')
const path = require('node:path')
const { spawn } = require('node:child_process')
const { ffmpeg, probe, run } = require('../src/media.cjs')
const { gpu } = require('./backend.cjs')
// Script lines passed so far, with the fraction of the current one.
function progress(b, t) {
  const i = b.beats.findLastIndex((x) => t >= x.at),
    from = b.beats[i].at
  return i + (t - from) / ((b.beats[i + 1]?.at ?? b.duration) - from)
}
function plate(folder, b) {
  const file = path.join(folder, 'scene.mp4')
  if (!fs.existsSync(file)) return
  const p = probe(file)
  if (
    (b.format === 'wide' ? p.width * 9 !== p.height * 16 : p.width * 16 !== p.height * 9) ||
    p.duration + 0.001 < b.duration
  )
    throw Error('scene.mp4 needs the project aspect ratio and at least the full project duration.')
  return file
}
function decode(file, w, h) {
  return [
    '-v',
    'error',
    '-xerror',
    '-protocol_whitelist',
    'file,pipe',
    '-f',
    'mov',
    '-i',
    file,
    '-an',
    '-sn',
    '-vf',
    'scale=' + w + ':' + h,
  ]
}
function still(file, c, t) {
  const g = c.getContext('2d'),
    im = g.createImageData(c.width, c.height)
  const raw = run(ffmpeg, [
    '-ss',
    String(t),
    ...decode(file, c.width, c.height),
    '-frames:v',
    '1',
    '-pix_fmt',
    'rgba',
    '-f',
    'rawvideo',
    'pipe:1',
  ])
  if (raw.length !== im.data.length) throw Error('Missing scene preview frame')
  im.data.set(raw)
  g.putImageData(im, 0, 0)
}
async function* stream(file, c, s) {
  const { width: w, height: h, fps, duration } = s
  const args = decode(file, w, h)
  args[args.length - 1] += ',fps=' + fps
  const proc = spawn(
    ffmpeg,
    [...args, '-frames:v', String(fps * duration), '-pix_fmt', 'rgba', '-f', 'rawvideo', 'pipe:1'],
    { windowsHide: true, stdio: ['ignore', 'pipe', 'inherit'] },
  )
  const done = new Promise((resolve) => {
    proc.on('error', () => resolve(1))
    proc.on('close', resolve)
  })
  const g = c.getContext('2d'),
    im = g.createImageData(w, h)
  let offset = 0
  try {
    for await (const chunk of proc.stdout) {
      let i = 0
      while (i < chunk.length) {
        const n = Math.min(chunk.length - i, im.data.length - offset)
        im.data.set(chunk.subarray(i, i + n), offset)
        i += n
        offset += n
        if (offset === im.data.length) {
          g.putImageData(im, 0, 0)
          offset = 0
          yield true
        }
      }
    }
    if ((await done) || offset) throw Error('Incomplete scene decode')
  } finally {
    proc.kill()
  }
}
async function* backgrounds(folder, c, b, s) {
  const file = plate(folder, b)
  if (file) {
    s.backend = 'scene.mp4'
    yield* stream(file, c, s)
    return
  }
  let device
  if (b.device !== 'cpu') {
    try {
      device = await gpu(c.width, c.height)
    } catch (e) {
      console.warn('Using CPU:', e.message)
    }
  }
  s.backend = device?.name || 'CPU'
  console.log('Orbit renderer:', s.backend)
  try {
    for (let j = 0; j < b.duration * s.fps; j++) {
      if (device) {
        try {
          c.getContext('2d').drawImage(await device.image(j / s.fps, progress(b, j / s.fps)), 0, 0)
        } catch (e) {
          console.warn('Resuming on CPU:', e.message)
          await device.close().catch(() => {})
          device = null
          s.backend += ' then CPU'
        }
      }
      yield !!device
    }
  } finally {
    if (device) await device.close().catch(() => {})
  }
}
module.exports = { plate, still, backgrounds }
