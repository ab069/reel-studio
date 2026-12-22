const fs = require('node:fs')
const path = require('node:path')
const catalog = require('../vendor/lumreels/templates/catalog.json')
const types = {
  story: {
    name: 'Stick-figure comedy',
    title: 'Special delivery',
    style: '003',
    lines: [
      'I mailed my cat a box.',
      'He sent it back.',
      'It just sneezed.',
      'He delivered it himself!',
    ],
  },
  match: {
    name: 'Bird matching game',
    title: 'Spot the twin',
    style: '016',
    lines: [
      'Find the matching star.',
      'Look at the stripes.',
      'Which one matches?',
      'Two stripes! The middle one.',
    ],
  },
  count: {
    name: 'Workshop counting song',
    title: 'Power up!',
    style: '044',
    lines: [
      'One glowing bolt.',
      'Here comes another.',
      'How many can you see?',
      'Three! Lights on!',
    ],
  },
  puzzle: {
    name: 'Wide visual experiment',
    title: 'A trick of the eye',
    style: '011',
    lines: [
      'Which orange dot looks bigger?',
      'Look at both centers.',
      'Watch the blue dots leave.',
      'The orange dots are equal.',
    ],
  },
  orbit: {
    name: 'Orbit · 3D',
    title: 'A world of rings',
    style: '062',
    lines: [
      'A moon sweeps into view.',
      'Watch the rings tilt.',
      'Follow the shadow.',
      'Back into orbit.',
    ],
  },
  explainer: {
    name: 'Kinetic text explainer',
    title: 'A better first draft',
    style: '062',
    lines: [
      'Start with a question.',
      'Pick one example.',
      'Show the change.',
      'End with the answer.',
    ],
  },
}
function text(value, limit, label) {
  if (
    typeof value !== 'string' ||
    !value.trim() ||
    value.length > limit ||
    /[\x00-\x1f]/.test(value)
  )
    throw Error(label + ' must have 1–' + limit + ' characters on one line.')
}
function validate(b) {
  if (typeof b.type !== 'string' || !Object.hasOwn(types, b.type)) throw Error('Choose a listed video type.')
  if (b.device !== undefined && !['auto', 'cpu', 'gpu'].includes(b.device))
    throw Error('Choose auto, cpu or gpu.')
  text(b.title, 56, 'Title')
  if (!['wide', 'vertical'].includes(b.format)) throw Error('Choose wide or vertical.')
  if (!Number.isInteger(b.duration) || b.duration < 8 || b.duration > 300)
    throw Error('Choose 8–300 whole seconds.')
  if (!Array.isArray(b.beats) || b.beats.length < 2 || b.beats.length > 100 || b.beats[0].at !== 0)
    throw Error('Start 2–100 beats at time 0.')
  for (const [i, beat] of b.beats.entries()) {
    const next = b.beats[i + 1]?.at ?? b.duration
    if (!Number.isFinite(beat.at) || next - beat.at < 0.75)
      throw Error('Beat ' + (i + 1) + ' needs at least 0.75 seconds before the next cue or end.')
    text(beat.caption, 78, 'Caption ' + (i + 1))
  }
  if (!/^#[0-9a-f]{6}$/i.test(b.accent)) throw Error('Use a six-digit hex colour for accent.')
  if (!catalog.some((row) => row.id === b.style))
    throw Error('Unknown studio style. Try node go.cjs styles')
  return b
}
function draft(opts, refs = []) {
  const kind = types[opts.type]
  if (typeof opts.type !== 'string' || !Object.hasOwn(types, opts.type))
    throw Error('Unknown type. Choose ' + Object.keys(types).join(', '))
  const lines = opts.lines ?? kind.lines
  if (!Array.isArray(lines) || lines.some((line) => typeof line !== 'string'))
    throw Error('Use a list of caption strings.')
  const avg = (key) => refs.reduce((sum, r) => sum + r[key], 0) / refs.length
  const tempo = refs.length ? avg('change') : 32
  const beatLength = tempo > 52 ? 2.5 : tempo < 17 ? 4 : 3
  const duration = Number(opts.duration || Math.max(8, Math.round(lines.length * beatLength)))
  const wide = refs.length ? avg('width') > avg('height') : opts.type === 'puzzle'
  const colors = refs.flatMap((r) => r.palette)
  const accent = colors.find(
    (c) =>
      parseInt(c.slice(1, 3), 16) + parseInt(c.slice(3, 5), 16) + parseInt(c.slice(5), 16) > 320,
  )
  return validate({
    type: opts.type,
    ...(opts.type === 'orbit' ? { device: opts.device || 'auto' } : {}),
    title: opts.title || kind.title,
    duration,
    format: opts.format || (wide ? 'wide' : 'vertical'),
    accent: accent || '#ffbe45',
    style: opts.style || kind.style,
    beats: lines.map((caption, i) => ({
      at: Math.round((i * duration * 1000) / lines.length) / 1000,
      caption: caption.trim(),
    })),
  })
}
function writeJSON(file, data) {
  fs.writeFileSync(file, JSON.stringify(data, null, 2) + '\n')
}
function readBrief(folder) {
  return validate(
    JSON.parse(fs.readFileSync(path.join(folder, 'brief.json'), 'utf8').replace(/^\uFEFF/, '')),
  )
}
function stamp(sec) {
  return new Date(Math.round(sec * 1000)).toISOString().slice(11, 23).replace('.', ',')
}
function subtitles(b) {
  return b.beats
    .map(({ at, caption }, i) =>
      [i + 1, stamp(at) + ' --> ' + stamp(b.beats[i + 1]?.at ?? b.duration), caption, ''].join(
        '\n',
      ),
    )
    .join('\n')
}
module.exports = { types, catalog, validate, draft, writeJSON, readBrief, subtitles }
