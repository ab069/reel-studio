const http = require('node:http'),
  fs = require('node:fs'),
  path = require('node:path')
const { execFile } = require('node:child_process')
const { promisify } = require('node:util')
const { types, moods, catalog, draft, writeJSON, readBrief } = require('../src/brief.cjs')
const root = path.resolve(__dirname, '..'),
  projects = path.join(root, 'projects')
const styles = require('../orbit/styles.json').sort((a, b) => a.number - b.number)
const mime = {
  html: 'text/html',
  css: 'text/css',
  js: 'text/javascript',
  png: 'image/png',
  webp: 'image/webp',
  mp4: 'video/mp4',
  json: 'application/json',
  srt: 'application/x-subrip',
  txt: 'text/plain',
}
function project(id) {
  if (!/^[a-zA-Z0-9-]+$/.test(id) || typeof id !== 'string') throw Error('Invalid project')
  const dir = path.join(projects, id)
  if (!fs.lstatSync(dir).isDirectory()) throw Error('Unknown project')
  return dir
}
async function cli(...args) {
  try {
    return (
      await promisify(execFile)(process.execPath, ['go.cjs', ...args], {
        cwd: root,
        windowsHide: true,
      })
    ).stdout
  } catch (e) {
    throw Error(e.stderr?.slice(-600) || 'Processing failed')
  }
}
async function body(req, max) {
  let size = 0,
    buf = []
  for await (const data of req) {
    size += data.length
    if (size > max) throw Error('File exceeds upload limit')
    buf.push(data)
  }
  return Buffer.concat(buf)
}
function sendFile(res, f) {
  if (!fs.lstatSync(f).isFile()) throw Error('Missing file')
  res.setHeader('Content-Type', mime[path.extname(f).slice(1)] || 'application/octet-stream')
  const size = fs.statSync(f).size
  const range = res.req.headers.range?.match(/^bytes=(\d+)-(\d*)$/)
  let start = 0,
    end = size - 1
  if (range) {
    start = Number(range[1])
    if (range[2]) end = Math.min(Number(range[2]), end)
    if (start > end) {
      res.writeHead(416, { 'Content-Range': 'bytes */' + size })
      return res.end()
    }
    res.statusCode = 206
    res.setHeader('Content-Range', 'bytes ' + start + '-' + end + '/' + size)
  }
  res.setHeader('Accept-Ranges', 'bytes')
  res.setHeader('Content-Length', end - start + 1)
  fs.createReadStream(f, { start, end })
    .on('error', () => res.destroy())
    .pipe(res)
}
function start() {
  fs.mkdirSync(projects, { recursive: true })
  let busy = false
  const server = http.createServer(async (req, res) => {
    const host = '127.0.0.1:' + server.address().port
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; frame-ancestors 'none'; object-src 'none'",
    )
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Cache-Control', 'no-store')
    const json = (data) => {
      res.setHeader('Content-Type', 'application/json')
      res.end(JSON.stringify(data))
    }
    try {
      if (
        req.headers.host !== host ||
        (req.headers.origin && req.headers.origin !== 'http://' + host)
      )
        throw Error('Local access only')
      const url = new URL(req.url, 'http://' + host),
        p = url.pathname
      if (req.method === 'GET') {
        if (p === '/' || ['/app.js', '/app.css'].includes(p))
          return sendFile(res, path.join(__dirname, p === '/' ? 'index.html' : p.slice(1)))
        if (/^\/still\/[0-9]{1,3}$/.test(p))
          return sendFile(
            res,
            path.join(
              root,
              'vendor/cpp/skills/code-to-video-cpp/library/stills',
              p.slice(7) + '.webp',
            ),
          )
        const htmlStill = p.match(/^\/html-still\/([0-9]{3})$/)
        if (htmlStill)
          return sendFile(
            res,
            path.join(root, 'vendor/lumreels/templates/thumbs', htmlStill[1] + '.webp'),
          )
        if (p === '/library')
          return json({
            types,
            moods,
            styles,
            catalog: catalog.map(({ id, name_en, blurb_en }) => ({ id, name_en, blurb_en })),
          })
        if (p === '/projects')
          return json(
            fs
              .readdirSync(projects)
              .filter(
                (id) => /^[\w-]+$/.test(id) && fs.existsSync(path.join(projects, id, 'brief.json')),
              ),
          )
        if (p === '/preview' && Object.hasOwn(types, url.searchParams.get('type')))
          return sendFile(res, path.join(__dirname, url.searchParams.get('type') + '.webp'))
        const match = p.match(
          /^\/files\/([\w-]+)\/(?:((?:draft|hd|full|smooth)-[\w-]+)\/)?(proof.png|brief.json|video.mp4|review.png|checks.json|cover.png|captions.srt|posting.txt|sample-1.png)$/,
        )
        if (match) {
          const dir = project(match[1]),
            sub = path.join(dir, match[2] || '')
          if (!fs.lstatSync(sub).isDirectory()) throw Error('Invalid export')
          return sendFile(res, path.join(sub, match[3]))
        }
        throw Error('Unknown page')
      }
      if (
        req.method !== 'POST' ||
        req.headers.origin !== 'http://' + host ||
        req.headers['x-studio'] !== '1'
      )
        throw Error('Use the local studio')
      if (busy) throw Error('Another job is in progress.')
      busy = true
      try {
        if (p === '/attach') {
          const id = url.searchParams.get('id'),
            dir = project(id),
            kind = url.searchParams.get('kind')
          const file = { voice: 'voice.wav', scene: 'scene.mp4', sample: 'reference.mp4' }[kind]
          if (typeof file !== 'string') throw Error('Invalid attachment')
          const target = path.join(dir, file)
          if (kind === 'scene' && readBrief(dir).type !== 'orbit')
            throw Error('Use Orbit for a rendered scene')
          const bytes = await body(req, 128 * 1024 * 1024)
          fs.writeFileSync(target, bytes, { flag: 'wx' })
          try {
            if (kind === 'voice')
              require('../src/speech.cjs').checkVoice(target, readBrief(dir).duration)
            if (kind === 'sample') await cli('analyze-local', id)
            if (kind === 'scene') await cli('proof', id)
            if (
              kind === 'voice' &&
              (bytes.toString('ascii', 8, 12) !== 'WAVE' ||
                bytes.toString('ascii', 0, 4) !== 'RIFF')
            )
              throw Error('Select a WAV recording')
          } catch (e) {
            fs.unlinkSync(target)
            throw e
          }
          return json({ id })
        }
        const data = JSON.parse(await body(req, 32768))
        if (p === '/create') {
          const b = draft(data)
          const dir = fs.mkdtempSync(path.join(projects, b.type + '-')),
            id = path.basename(dir)
          writeJSON(path.join(dir, 'brief.json'), b)
          await cli('proof', id)
          return json({ id })
        }
        const dir = project(data.id)
        if (p === '/proof') {
          await cli('proof', data.id)
          return json({ id: data.id })
        }
        if (p === '/render') {
          if (!['draft', 'hd', 'full', 'smooth'].includes(data.quality)) throw Error('Invalid size')
          const log = await cli('render', data.id, '--quality', data.quality)
          const out = log.match(/check [\w-]+\/([\w-]+)/)?.[1]
          if (!out) throw Error('Check terminal output')
          return json({
            out,
            backend: require(path.join(dir, out, 'settings.json')).backend || 'Canvas CPU',
            stiff: require(path.join(dir, out, 'checks.json')).stiff,
          })
        }
        throw Error('Unknown command')
      } finally {
        busy = false
      }
    } catch (e) {
      res.statusCode = 400
      json({ error: e.message })
    }
  })
  server.listen(Number(process.env.REEL_PORT || 0), '127.0.0.1', () => {
    const url = 'http://127.0.0.1:' + server.address().port
    console.log('Reel Studio · ' + url + ' · Ctrl+C to stop')
    const [app, ...args] =
      process.platform === 'win32'
        ? ['rundll32.exe', 'url.dll,FileProtocolHandler']
        : process.platform === 'darwin'
          ? ['open']
          : ['xdg-open']
    if (!process.env.REEL_NO_OPEN) execFile(app, [...args, url], { windowsHide: true }, () => {})
  })
}
module.exports = { start }
