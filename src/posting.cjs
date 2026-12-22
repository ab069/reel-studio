// Checks a filled posting.txt against docs/publishing.md and the YouTube length limits.
// Limits follow youtube-automation-agent (MIT), utils/youtube-metadata-validator.js.
// shortcut: checks shape and length only; read the copy aloud to judge the writing.
const HEADINGS = ['YOUTUBE TITLE', 'YOUTUBE DESCRIPTION', 'STUDIO TAGS', 'YOUTUBE HASHTAGS', 'FACEBOOK OPENING LINE', 'FACEBOOK CAPTION', 'COVER', 'SCRIPT']

function sections(text) {
  const out = {}
  let name
  for (const line of text.replace(/^\uFEFF/, '').split(/\r?\n/)) {
    if (HEADINGS.includes(line.trim())) out[(name = line.trim())] = []
    else if (name) out[name].push(line)
  }
  for (const key in out) out[key] = out[key].join('\n').trim()
  return out
}

function problems(text) {
  const card = sections(text),
    found = []
  // The script is the film itself, so it is not publishing copy to check.
  for (const name of HEADINGS.slice(0, -1)) {
    if (!card[name]) found.push(name + ' is missing or empty.')
    else if (card[name].includes('[write:')) found.push(name + ' still has a [write] line.')
  }
  if (found.length) return found
  const title = card['YOUTUBE TITLE']
  if (title.includes('\n') || title.length > 100) found.push('YOUTUBE TITLE must be one line of at most 100 characters.')
  if (/[<>]/.test(title + card['YOUTUBE DESCRIPTION'])) found.push('YouTube rejects < and > in titles and descriptions.')
  if (card['YOUTUBE DESCRIPTION'].length > 5000) found.push('YOUTUBE DESCRIPTION is over 5000 characters.')
  const tags = card['STUDIO TAGS']
  if (tags.includes('#') || tags.length > 500) found.push('STUDIO TAGS must have no # and at most 500 characters.')
  const hashtags = card['YOUTUBE HASHTAGS'].split(/\s+/)
  if (hashtags.length > 3 || !hashtags.every((h) => /^#[\p{L}\p{N}_]+$/u.test(h)))
    found.push('YOUTUBE HASHTAGS must be one to three hashtags.')
  if (card['FACEBOOK CAPTION'] === card['YOUTUBE DESCRIPTION'])
    found.push('FACEBOOK CAPTION must differ from the YouTube description.')
  return found
}

module.exports = { problems, sections }
