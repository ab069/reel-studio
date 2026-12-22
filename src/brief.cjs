const fs = require('node:fs')
const path = require('node:path')
const { effects } = require('./sound.cjs')
const catalog = require('../vendor/lumreels/templates/catalog.json')
const speakers = { pip: 'Pip', vale: 'Vale' }
// The faces a duo line can ask for, each with the sound that helps it land, if any.
const moods = {
  calm: null,
  happy: null,
  worried: null,
  shock: 'boing',
  angry: 'thud',
  sad: null,
  sly: 'whoosh',
  confused: null,
  proud: 'bell',
  strain: null,
}
const types = {
  duo: {
    name: 'Two-character comedy with acting',
    title: 'The last cookie',
    style: '003',
    lines: [
      'Pip: Someone bit my cookie!',
      'Vale: How awful. Any clues?',
      'Pip: Crumbs. On your chin.',
      'Vale: It needed more sugar.',
      'Vale: So I baked you this.',
    ],
    // [beat, seconds after it starts, sound]
    sfx: [
      [0, 0.1, 'boing'],
      [1, 0, 'whoosh'],
      [2, 0.75, 'pop'],
      [3, 0.1, 'thud'],
      [4, 0.35, 'whoosh'],
      [4, 0.75, 'bell'],
    ],
  },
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
    sfx: [
      [0, 1.3, 'whoosh'],
      [1, 0.32, 'thud'],
      [2, 0.7, 'pop'],
      [2, 1.9, 'pop'],
      [3, 0, 'boing'],
      [3, 1, 'bell'],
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
    sfx: [
      [0, 0.25, 'pop'],
      [0, 0.45, 'pop'],
      [0, 0.65, 'pop'],
      [3, 0.15, 'whoosh'],
      [3, 0.75, 'bell'],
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
    sfx: [
      [0, 0.75, 'pop'],
      [1, 0.75, 'pop'],
      [2, 0.75, 'pop'],
      [3, 0.25, 'bell'],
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
    sfx: [
      [2, 0.3, 'whoosh'],
      [3, 0.5, 'whoosh'],
      [3, 1.15, 'bell'],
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
    sfx: [
      [1, 0, 'whoosh'],
      [2, 0, 'whoosh'],
      [3, 0, 'whoosh'],
      [3, 0.3, 'bell'],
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
    if (beat.who !== undefined && !Object.hasOwn(speakers, beat.who))
      throw Error('Beat ' + (i + 1) + ' speaker must be ' + Object.keys(speakers).join(' or '))
    if (beat.mood !== undefined && !(beat.who && Object.hasOwn(moods, beat.mood)))
      throw Error('Beat ' + (i + 1) + ' mood needs a speaker and one of ' + Object.keys(moods).join(', '))
  }
  if (b.sfx !== undefined && !Array.isArray(b.sfx)) throw Error('Use a list for sfx.')
  for (const s of b.sfx || [])
    if (!Object.hasOwn(effects, s.sound) || !(s.at >= 0 && s.at < b.duration))
      throw Error('Each sfx needs an at time inside the film and one of ' + Object.keys(effects).join(', '))
  if (!/^#[0-9a-f]{6}$/i.test(b.accent)) throw Error('Use a six-digit hex colour for accent.')
  if (!catalog.some((row) => row.id === b.style))
    throw Error('Unknown studio style. Try node go.cjs styles')
  return b
}
// "Pip (angry): Hello" gives the line and the mood to Pip. Both stay out of the caption and the speech.
function spoken(line) {
  const [, name, mood, rest] = line.trim().match(/^(pip|vale)\s*(?:\(([^)]*)\)\s*)?:\s*(.*)$/i) || []
  if (!name) return { caption: line.trim() }
  return {
    caption: rest,
    who: name.toLowerCase(),
    ...(mood === undefined ? {} : { mood: mood.trim().toLowerCase() }),
  }
}
// The cookie script has its own props and action. Any other duo script is acted from its moods.
const isCookie = (beats) =>
  beats.map((x) => x.caption).join('\n') === types.duo.lines.map((x) => spoken(x).caption).join('\n')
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
  const beats = lines.map(spoken)
  // Dialogue gets time by length. The other starters time their action to even beats.
  const weight = beats.map((x) => (opts.type === 'duo' ? 4 + x.caption.split(/\s+/).length : 1))
  const total = weight.reduce((a, w) => a + w, 0)
  let passed = 0
  beats.forEach((x, i) => {
    x.at = Math.round((passed * duration * 1000) / total) / 1000
    passed += weight[i]
  })
  const cues =
    opts.type === 'duo' && !isCookie(beats)
      ? beats.flatMap((x, i) => (moods[x.mood] && x.mood !== beats[i - 1]?.mood ? [[i, 0.1, moods[x.mood]]] : []))
      : beats.length === kind.lines.length
        ? kind.sfx || []
        : []
  const sfx = cues
    .filter(([i, dt]) => beats[i] && beats[i].at + dt < duration)
    .map(([i, dt, sound]) => ({ at: Math.round((beats[i].at + dt) * 1000) / 1000, sound }))
  return validate({
    type: opts.type,
    ...(opts.type === 'orbit' ? { device: opts.device || 'auto' } : {}),
    title: opts.title || kind.title,
    duration,
    format: opts.format || (wide ? 'wide' : 'vertical'),
    accent: accent || '#ffbe45',
    style: opts.style || kind.style,
    beats: beats.map(({ at, ...x }) => ({ at, ...x })),
    ...(sfx.length ? { sfx } : {}),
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
    .map(({ at, caption, who }, i) =>
      [
        i + 1,
        stamp(at) + ' --> ' + stamp(b.beats[i + 1]?.at ?? b.duration),
        (who ? speakers[who] + ': ' : '') + caption,
        '',
      ].join('\n'),
    )
    .join('\n')
}
module.exports = { types, speakers, moods, isCookie, catalog, validate, draft, writeJSON, readBrief, subtitles }
