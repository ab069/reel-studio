const fs = require('node:fs')
const path = require('node:path')
const { readBrief, writeJSON } = require('./brief.cjs')

// shortcut: inline upload only, up to 20 MB; upgrade to the Gemini Files API for longer reels
const LIMIT = 20 * 1024 * 1024

function prompt(b) {
  return [
    'You review a short animated video against its brief. Watch and listen to the whole clip.',
    `Title: ${b.title}. Type: ${b.type}. Target duration: ${b.duration} seconds. Format: ${b.format}.`,
    'Captions, in order, must appear on screen and match the narration:',
    ...(b.lines || []).map((l, i) => `${i + 1}. ${l}`),
    `Report only problems a viewer would notice: captions missing, wrong or colliding; action unclear in the first two seconds; narration out of sync with the picture; objects or characters that vanish or jump; a missing or broken ending. Give the timestamp in seconds, from 0 to ${b.duration}.`,
    'Return JSON only: {"findings":[{"t":number,"severity":"fail" or "warn","issue":"...","fix":"..."}]}. Return an empty list if there are no problems.',
  ].join('\n')
}

// The model's output is untrusted: keep only well-formed findings and derive the verdict here.
function normalize(raw, seconds) {
  const list = Array.isArray(raw?.findings) ? raw.findings : []
  const findings = list
    .filter((f) => f && typeof f.issue === 'string')
    .map((f) => ({
      t: Number.isFinite(f.t) ? Math.min(Math.max(f.t, 0), seconds) : null,
      severity: f.severity === 'fail' ? 'fail' : 'warn',
      issue: f.issue.slice(0, 300),
      fix: String(f.fix ?? '').slice(0, 300),
    }))
  return { verdict: findings.some((f) => f.severity === 'fail') ? 'fail' : 'pass', findings }
}

async function review(exportDir) {
  const key = process.env.GEMINI_API_KEY,
    model = process.env.GEMINI_REVIEW_MODEL
  if (!key || !model) throw Error('Set GEMINI_API_KEY and GEMINI_REVIEW_MODEL to run the review.')
  const video = path.join(exportDir, 'video.mp4')
  if (fs.statSync(video).size > LIMIT) throw Error('Video is over 20 MB. Review a smaller draft.')
  const b = readBrief(path.dirname(exportDir))
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
    {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              { inline_data: { mime_type: 'video/mp4', data: fs.readFileSync(video).toString('base64') } },
              { text: prompt(b) },
            ],
          },
        ],
        generationConfig: { responseMimeType: 'application/json' },
      }),
    },
  )
  if (!res.ok) throw Error('Gemini review failed: HTTP ' + res.status)
  const text = (await res.json()).candidates?.[0]?.content?.parts?.[0]?.text
  if (!text) throw Error('Gemini returned no review text.')
  let raw
  try {
    raw = JSON.parse(text)
  } catch {
    throw Error('Gemini review was not JSON.')
  }
  const result = normalize(raw, b.duration)
  writeJSON(path.join(exportDir, 'review.json'), result)
  return result
}

module.exports = { review, normalize, prompt }
