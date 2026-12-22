// Turns a two-character script into acting and camera cuts. One mood per line is enough.
const { HANDS } = require('./rigs/acting.cjs')

const REST = { turn: 0.45, body: 0.15, lean: 0, ht: 0, crouch: 0, shake: 0, px: 0.8, py: 0, L: [-62, -52], R: [62, -52], lh: 'rest', rh: 'rest' }
const FLAT = { R: [96, -108], rh: 'flat' }
// Poses for each mood. A long line moves through them in turn. step is the move towards the other character.
const POSES = {
  calm: [{ ...FLAT }, { ...HANDS.hips, ht: 0.05 }, { L: [-84, -112], lh: 'flat', ht: -0.05, px: 0.4 }],
  happy: [{ ...HANDS.cheer, lean: 0.04, hop: 24 }, { L: [-88, -142], lh: 'open', R: [54, -66], rh: 'grip', step: 14 }],
  worried: [{ L: [10, -78], R: [40, -82], lh: 'grip', rh: 'grip', lean: -0.06, step: -10 }, { L: [-88, -124], lh: 'open', R: [48, -70], rh: 'grip', ht: 0.1, px: 0.5, py: 0.4 }],
  shock: [{ ...HANDS.gasp, lean: -0.14, step: -14, hop: 18 }, { L: [-84, -130], lh: 'open', R: [70, -60], rh: 'open', lean: 0.06 }],
  angry: [{ L: [122, -132], lh: 'point', R: [34, -34], body: 0.7, lean: 0.16, ht: -0.04, step: 18 }, { ...HANDS.hips, lean: 0.12, ht: -0.06, step: 18 }],
  sad: [{ ...HANDS.slump, px: 0.2, py: 0.9 }, { R: [40, -88], rh: 'grip', ht: 0.15, lean: 0.05, py: 0.4, step: -10 }],
  sly: [{ R: [100, -90], rh: 'flat', ht: -0.09, px: -0.7, py: -0.3 }, { L: [-10, -90], R: [40, -96], lh: 'grip', rh: 'grip', lean: 0.1, step: 14 }],
  confused: [{ ...HANDS.think, R: [50, -98], ht: 0.11, px: 0.3, py: -0.6 }, { L: [-92, -112], R: [94, -112], lh: 'flat', rh: 'flat', ht: -0.08 }],
  proud: [{ ...HANDS.hips, lean: -0.09, ht: -0.06 }, { R: [80, -138], rh: 'thumb', L: [-58, -66], lh: 'grip', lean: 0.04 }],
  strain: [{ L: [-46, -112], R: [54, -112], lh: 'grip', rh: 'grip', crouch: 8, shake: 1.6 }, { L: [-60, -150], R: [66, -150], lh: 'grip', rh: 'grip', lean: -0.08, shake: 1.6 }],
}
// How the other character takes the line.
const REACT = { calm: 'calm', happy: 'happy', worried: 'worried', shock: 'shock', angry: 'worried', sad: 'worried', sly: 'confused', confused: 'calm', proud: 'sly', strain: 'worried' }
const HOME = { pip: { x: 148, y: 642, s: 0.98, face: 1 }, vale: { x: 392, y: 642, s: 0.98, face: -1 } }
const mood = (beat) => beat.mood || (/\?\s*$/.test(beat.caption) ? 'confused' : 'calm')

function pose(who, e, n) {
  const { step = 0, hop = 0, ...p } = POSES[e][n % POSES[e].length]
  const { x, face } = HOME[who]
  return [{ ...REST, ...p, e, x: x + face * step }, n ? {} : { hop }]
}
// Returns keyed acting for both characters and a list of [time, shot], where shot is pip, vale or two.
function direct({ beats, duration }) {
  const keys = { pip: [], vale: [] },
    shots = []
  beats.forEach((beat, i) => {
    const end = beats[i + 1]?.at ?? duration,
      e = mood(beat)
    for (const who of ['pip', 'vale']) {
      const speaks = beat.who === who
      const face = speaks ? e : beat.who ? REACT[e] : 'calm'
      // The listener answers a moment late, and moves less often.
      const [late, every] = speaks ? [0, 1.35] : [0.45, 1.8]
      for (let n = 0, t = beat.at + late; !n || t < end - 0.6; n++, t += every) keys[who].push([t, ...pose(who, face, speaks ? n : n + 1)])
    }
    // Open wide, then favour the speaker. A long line cuts to the listener and back.
    const other = beat.who === 'pip' ? 'vale' : 'pip'
    const order = beat.who ? [i % 3 ? beat.who : 'two', other, 'two', beat.who] : ['two']
    for (let n = 0, t = beat.at; !n || t < end - 1; n++, t += 2.4) {
      const shot = order[n % order.length]
      shots.push([t, shot === shots.at(-1)?.[1] ? (shot === 'two' ? beat.who || (n % 2 ? 'pip' : 'vale') : 'two') : shot])
    }
  })
  // Start on the first pose so frame one already tells the story.
  for (const who of ['pip', 'vale']) keys[who][0] = [0, { ...HOME[who], ...keys[who][0][1] }]
  return { keys, shots }
}
module.exports = { direct, POSES, REACT }
