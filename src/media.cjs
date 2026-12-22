const fs = require('node:fs')
const path = require('node:path')
const { spawnSync } = require('node:child_process')
const { createCanvas, GlobalFonts } = require('@napi-rs/canvas')

const root = path.resolve(__dirname, '..')
for (const weight of ['Black', 'Bold']) {
  const file = path.join(root, 'fonts', 'Poppins-' + weight + '.ttf')
  if (!GlobalFonts.registerFromPath(file, 'Studio' + weight)) throw Error('Missing font ' + file)
}
function binary(name) {
  if (process.env[name.toUpperCase() + '_PATH']) return process.env[name.toUpperCase() + '_PATH']
  if (spawnSync(name, ['-version'], { windowsHide: true, timeout: 5000 }).status === 0) return name
  return require('@' + name + '-installer/' + name).path
}
const ffmpeg = binary('ffmpeg'),
  ffprobe = binary('ffprobe')
function run(cmd, args, options = {}) {
  const proc = spawnSync(cmd, args, {
    windowsHide: true,
    timeout: 180000,
    maxBuffer: 32 * 1024 * 1024,
    ...options,
  })
  if (proc.error) throw proc.error
  if (proc.status !== 0)
    throw Error(path.basename(cmd) + ' failed. ' + proc.stderr.toString().trim().slice(-800))
  return proc.stdout
}
const local = ['-protocol_whitelist', 'file,pipe', '-format_whitelist', 'mov,matroska,webm,avi,wav']
function probe(file) {
  if (!fs.statSync(file).isFile()) throw Error('Expected a local media file')
  const data = JSON.parse(
    run(ffprobe, ['-v', 'error', ...local, '-show_streams', '-show_format', '-of', 'json', file]),
  )
  const video = data.streams.find((s) => s.codec_type === 'video' && !s.disposition?.attached_pic)
  const audio = data.streams.find((s) => s.codec_type === 'audio')
  if (!video || !video.width || !video.height) throw Error('No usable video stream')
  const duration = Number(video.duration || data.format.duration)
  if (!Number.isFinite(duration) || duration <= 0) throw Error('Unknown video duration')
  const [num, den] = video.avg_frame_rate.split('/').map(Number)
  const rotated =
    Math.abs(
      Number(video.side_data_list?.find((x) => x.rotation)?.rotation ?? video.tags?.rotate ?? 0),
    ) %
      180 ===
    90
  return {
    width: rotated ? video.height : video.width,
    height: rotated ? video.width : video.height,
    duration,
    fps: den ? Number((num / den).toFixed(3)) : 0,
    video: video.codec_name,
    audio: audio?.codec_name || null,
    audioSeconds: Number(audio?.duration) || 0,
    frames: Number(video.nb_frames) || 0,
    pixelFormat: video.pix_fmt,
    index: video.index,
  }
}

// Decode frames at equally spaced midpoints. Only aggregate colour and motion enter the animation.
function analyze(file, sheetFile) {
  const info = probe(file)
  const wide = info.width > info.height
  const w = wide ? 288 : 162,
    h = wide ? 162 : 288
  const sheet = createCanvas(w * 4, h * 2),
    g = sheet.getContext('2d')
  const colors = new Map(),
    deltas = [],
    contrasts = [],
    times = []
  let prev
  for (let i = 0; i < 8; i++) {
    const t = Math.max(
      0,
      Math.min(((i + 0.5) * info.duration) / 8, info.duration - 1 / (info.fps || 24)),
    )
    const data = run(ffmpeg, [
      '-v',
      'error',
      ...local,
      '-ss',
      t.toFixed(5),
      '-i',
      file,
      '-map',
      '0:' + info.index,
      '-frames:v',
      '1',
      '-vf',
      'scale=' +
        w +
        ':' +
        h +
        ':force_original_aspect_ratio=decrease,pad=' +
        w +
        ':' +
        h +
        ':(ow-iw)/2:(oh-ih)/2',
      '-pix_fmt',
      'rgba',
      '-f',
      'rawvideo',
      'pipe:1',
    ])
    if (data.length !== w * h * 4) throw Error('Unable to decode a frame at ' + t.toFixed(2) + 's')
    const img = g.createImageData(w, h)
    img.data.set(data)
    const x = (i % 4) * w,
      y = Math.floor(i / 4) * h
    g.putImageData(img, x, y)
    g.fillStyle = '#121321cc'
    g.fillRect(x, y, 62, 22)
    g.font = '12px StudioBold'
    g.fillStyle = 'white'
    g.fillText(t.toFixed(1) + 's', x + 5, y + 16)
    times.push(Number(t.toFixed(3)))
    let diff = 0,
      lo = 255,
      hi = 0
    for (let j = 0; j < data.length; j += 16) {
      const rgb = [data[j], data[j + 1], data[j + 2]]
      const light = (rgb[0] * 3 + rgb[1] * 6 + rgb[2]) / 10
      lo = Math.min(lo, light)
      hi = Math.max(hi, light)
      if (prev) diff += rgb.reduce((v, c, k) => v + Math.abs(c - prev[j + k]), 0)
      if (light < 26 || light > 236 || Math.max(...rgb) - Math.min(...rgb) < 32) continue
      const hex = '#' + rgb.map((v) => ((v & 224) + 16).toString(16)).join('')
      colors.set(hex, (colors.get(hex) || 0) + 1)
    }
    if (prev) deltas.push(diff / (Math.ceil(data.length / 16) * 3))
    contrasts.push(hi - lo)
    prev = data
  }
  fs.writeFileSync(sheetFile, sheet.toBuffer('image/png'))
  const palette = [...colors]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map((c) => c[0])
  const change = Number((deltas.reduce((a, b) => a + b, 0) / deltas.length).toFixed(2))
  return { ...info, times, palette, change, minContrast: Math.round(Math.min(...contrasts)) }
}

// Finds stiff passages. Limits were set on finished cartoons, at 6 frames a second.
//   held shot   one shot runs too long without a cut
//   stuck pose  for over 2 s the picture only repeats what the shot already showed
// shortcut: it cannot tell good acting from bad, so a clean result still needs a look at the film.
const RATE = 6
function stiffness(frames, tall) {
  const found = [],
    size = frames[0]?.length || 1,
    held = tall ? 8 : 16
  const share = (a, b, by) => {
    let n = 0
    for (let k = 0; k < size; k++) if (Math.abs(a[k] - b[k]) > by) n++
    return n / size
  }
  const cuts = [0]
  for (let i = 1; i < frames.length; i++) if (share(frames[i], frames[i - 1], 25) > 0.45) cuts.push(i)
  cuts.push(frames.length)
  const sec = (i) => (i / RATE).toFixed(1)
  for (let c = 0; c + 1 < cuts.length; c++) {
    const a = cuts[c],
      z = cuts[c + 1]
    if ((z - a) / RATE > held) found.push('held shot ' + sec(a) + '-' + sec(z) + 's')
    let start = -1
    for (let i = a + RATE + 1; i <= z; i++) {
      let stuck = false
      if (i < z)
        for (let j = Math.max(a, i - 12 * RATE); j < i - RATE && !stuck; j++)
          stuck = share(frames[j], frames[i], 18) < 0.04
      if (stuck && start < 0) start = i
      if (!stuck && start >= 0) {
        if ((i - start) / RATE > 2) found.push('stuck pose ' + sec(start) + '-' + sec(i) + 's')
        start = -1
      }
    }
  }
  return found
}
// stage is the part of the frame that holds the animation, as fractions x, y, width, height.
function motion(file, tall, [x, y, w, h] = [0, 0, 1, 1]) {
  const [W, H] = tall && h === 1 ? [72, 128] : [128, 72]
  const crop = 'crop=iw*' + w + ':ih*' + h + ':iw*' + x + ':ih*' + y
  const raw = run(
    ffmpeg,
    ['-v', 'error', ...local, '-i', file, '-an', '-vf'].concat(
      ['fps=' + RATE + ',' + crop + ',scale=' + W + ':' + H + ':flags=area'],
      ['-pix_fmt', 'gray', '-f', 'rawvideo', 'pipe:1'],
    ),
  )
  const frames = []
  for (let i = 0; i + W * H <= raw.length; i += W * H) frames.push(raw.subarray(i, i + W * H))
  return stiffness(frames, tall)
}

function verify(file, expected, sheetFile) {
  const result = analyze(file, sheetFile)
  const { width, height, fps, duration } = expected
  const errors = []
  if (result.width !== width || result.height !== height || result.fps !== fps)
    errors.push('frame geometry or fps')
  if (result.frames !== Math.round(fps * duration) || Math.abs(result.duration - duration) > 0.05)
    errors.push('frame count or duration')
  if (result.video !== 'h264' || result.audio !== 'aac' || result.pixelFormat !== 'yuv420p')
    errors.push('codecs')
  if (Math.abs(result.audioSeconds - duration) > 0.12) errors.push('audio duration')
  if (result.change < 0.3 || result.minContrast < 30) errors.push('static or blank frames')
  // Decode both streams to EOF, checking decode errors even between the eight review frames.
  run(ffmpeg, ['-v', 'error', '-xerror', '-i', file, '-map', '0:v', '-map', '0:a', '-f', 'null', '-'])
  const pcm = run(ffmpeg, [
    '-v',
    'error',
    '-i',
    file,
    '-vn',
    '-ar',
    '16000',
    '-ac',
    '1',
    '-f',
    's16le',
    'pipe:1',
  ])
  let peak = 0
  for (let i = 0; i < pcm.length; i += 2) peak = Math.max(peak, Math.abs(pcm.readInt16LE(i)))
  if (peak < 100 || peak >= 32767) errors.push('silent or clipped audio')
  if (errors.length) throw Error('Check failed for ' + errors.join(', '))
  const stiff = motion(file, height > width, expected.stage)
  return { ...result, stiff, peakDb: Number((20 * Math.log10(peak / 32768)).toFixed(2)), decoded: true }
}
module.exports = { root, run, ffmpeg, ffprobe, probe, analyze, verify, stiffness }
