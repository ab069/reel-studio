const path = require('node:path'),
  fs = require('node:fs')
const { run, ffmpeg, ffprobe } = require('./media.cjs')
const { readBrief } = require('./brief.cjs')
function checkVoice(file, limit) {
  const seconds = Number(
    run(ffprobe, [
      '-v',
      'error',
      '-protocol_whitelist',
      'file,pipe',
      '-f',
      'wav',
      '-show_entries',
      'format=duration',
      '-of',
      'csv=p=0',
      file,
    ])
      .toString()
      .trim(),
  )
  if (!Number.isFinite(seconds) || seconds <= 0 || seconds > limit + 0.01)
    throw Error(
      'Voice recording must fit within ' +
        limit +
        ' seconds. Check the WAV or extend your project.',
    )
}
async function speak(folder) {
  const b = readBrief(folder),
    file = path.join(folder, 'voice.wav')
  if (fs.existsSync(file))
    throw Error('Keep your previous voice.wav safe. Move it before generating a new take.')
  const key = process.env.ELEVENLABS_API_KEY,
    id = process.env.ELEVENLABS_VOICE_ID
  if (!key || !id || !/^\w{1,64}$/.test(id))
    throw Error('Set ELEVENLABS_API_KEY and ELEVENLABS_VOICE_ID locally.')
  const clips = []
  for (const [i, beat] of b.beats.entries()) {
    const text = beat.caption.replace(/\[[^\]]*\]/g, '').trim()
    if (!text) continue
    // A second voice for a named speaker, such as ELEVENLABS_VOICE_ID_PIP.
    const voice = (beat.who && process.env['ELEVENLABS_VOICE_ID_' + beat.who.toUpperCase()]) || id
    if (!/^\w{1,64}$/.test(voice)) throw Error('Check the ElevenLabs voice ID for ' + beat.who + '.')
    const r = await fetch(
      'https://api.elevenlabs.io/v1/text-to-speech/' + voice + '?output_format=mp3_44100_128',
      {
        method: 'POST',
        redirect: 'error',
        signal: AbortSignal.timeout(60000),
        headers: { 'xi-api-key': key, 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, model_id: 'eleven_multilingual_v2' }),
      },
    )
    if (!r.ok)
      throw Error(
        'ElevenLabs returned ' +
          r.status +
          ' on line ' +
          (i + 1) +
          '. Check voice access, key and quota.',
      )
    const pcm = run(
      ffmpeg,
      [
        '-v',
        'error',
        '-f',
        'mp3',
        '-i',
        'pipe:0',
        '-ac',
        '1',
        '-ar',
        '24000',
        '-f',
        's16le',
        'pipe:1',
      ],
      { input: Buffer.from(await r.arrayBuffer()) },
    )
    const start = Math.round(beat.at * 24000) * 2,
      end = Math.round((b.beats[i + 1]?.at ?? b.duration) * 24000) * 2
    if (!pcm.length || start + pcm.length > end)
      throw Error('Shorten line ' + (i + 1) + ' or give it more time.')
    clips.push({ pcm, start })
  }
  if (!clips.length) throw Error('No spoken lines.')
  const input = Buffer.alloc(b.duration * 48000)
  for (const { pcm, start } of clips) pcm.copy(input, start)
  run(
    ffmpeg,
    ['-n', '-v', 'error', '-f', 's16le', '-ar', '24000', '-ac', '1', '-i', 'pipe:0', file],
    { input },
  )
}
module.exports = { checkVoice, speak }
