#!/usr/bin/env node
const fs = require('node:fs')
const path = require('node:path')
const { spawnSync } = require('node:child_process')
const { createInterface } = require('node:readline')
const { parseArgs } = require('node:util')
const { types, catalog, draft, writeJSON, readBrief } = require('./src/brief.cjs')
const engine = path.join(__dirname, 'vendor', 'lumreels')
const projects = path.join(__dirname, 'projects')
const usage =
  'node go.cjs [setup | ui | job FILE [--quality draft] | demo | new orbit [--device auto|cpu|gpu] | analyze FILE... | new TYPE [--sample FILE] [--title TITLE] [--lines "a|b"] [--duration 12] [--format wide] [--quality draft] | proof ID [--custom] | voice ID [--fit] | eleven ID | render ID [--quality full] [--custom] | check ID/EXPORT | styles [TERM] | design ID [STYLE] | studio | doctor [--hardware] | clip JOB.json [--go] | storyboard BOARD.json [--go] | character [add NAME "LOOK"] | clip-get MODEL REQUEST_ID | posting ID | review ID/EXPORT]'
function install(dir) {
  console.log('Installing locked packages in ' + dir)
  const args = ['ci', '--no-audit', '--no-fund', '--ignore-scripts', '--include=optional']
  const options = { cwd: dir, windowsHide: true, stdio: 'inherit' }
  // Windows ships npm as a batch file. Only the fixed install command goes to the shell.
  const result =
    process.platform === 'win32'
      ? spawnSync('npm.cmd ' + args.join(' '), { ...options, shell: true })
      : spawnSync('npm', args, options)
  if (result.status !== 0)
    throw Error('Install failed. Check Node 22+, npm, registry and network access.')
}
function launch(args, cwd = engine) {
  const res = spawnSync(process.execPath, args, {
    cwd,
    stdio: 'inherit',
    windowsHide: true,
    env: { ...process.env, LUMREELS_SKIP_UPDATE: '1' },
  })
  if (res.status !== 0) throw Error('Command failed. See the output above.')
}
function setupEngine() {
  if (!fs.existsSync(path.join(engine, 'node_modules', 'hyperframes'))) install(engine)
  if (!fs.existsSync(path.join(engine, 'engine', 'vendor', 'three.module.js')))
    launch(['engine/setup.mjs'])
}
function narrate(folder, fit) {
  readBrief(folder)
  if (fs.existsSync(path.join(folder, 'voice.wav')))
    throw Error('Move your existing voice.wav before creating another recording.')
  const win = process.platform === 'win32'
  const python =
    process.env.REEL_PYTHON ||
    path.join(__dirname, '.venv', win ? 'Scripts/python.exe' : 'bin/python')
  function exec(exe, args) {
    const ret = spawnSync(exe, args, { cwd: __dirname, windowsHide: true, stdio: 'inherit' })
    if (ret.error)
      throw Error('For voice install Python 3.12 or set REEL_PYTHON. ' + ret.error.message)
    if (ret.status !== 0)
      throw Error('Narration stopped. See the message above. You can still render with music.')
  }
  if (!process.env.REEL_PYTHON) {
    if (!fs.existsSync(python)) exec(win ? 'python' : 'python3', ['-m', 'venv', '.venv'])
    exec(python, [
      '-m',
      'pip',
      'install',
      '--disable-pip-version-check',
      '-q',
      '-r',
      'production/voice-requirements.txt',
    ])
  }
  exec(python, ['production/models.py'])
  exec(python, ['production/narrate.py', folder, ...(fit ? ['--fit'] : [])])
}
function locate(id, output = false) {
  if (
    !id ||
    !new RegExp(output ? '^[a-zA-Z0-9-]+[/\\\\][a-zA-Z0-9-]+$' : '^[a-zA-Z0-9-]+$').test(id)
  )
    throw Error(
      output
        ? 'Use ID/export-folder from a successful render.'
        : 'Use the project ID printed by new.',
    )
  return path.join(projects, id)
}
function create(type) {
  fs.mkdirSync(projects, { recursive: true })
  return fs.mkdtempSync(path.join(projects, type + '-'))
}
function inspect(samples, folder) {
  const { analyze } = require('./src/media.cjs')
  if (samples.length > 6) throw Error('Use up to six local video samples.')
  const refs = samples.map((sample, i) => {
    const file = path.resolve(sample.trim().replace(/^["']|["']$/g, ''))
    const grid = path.join(folder, 'sample-' + (i + 1) + '.png')
    const info = analyze(file, grid)
    console.log(
      'Sample ' +
        (i + 1) +
        ' · ' +
        info.width +
        '×' +
        info.height +
        ' · ' +
        info.duration.toFixed(2) +
        's · ' +
        info.fps +
        ' fps · ' +
        (info.audio || 'no audio') +
        ' · change ' +
        info.change +
        ' · ' +
        info.palette.join(' '),
    )
    console.log(grid)
    return info
  })
  writeJSON(path.join(folder, 'references.json'), refs)
  return refs
}
function design(folder, id) {
  const b = readBrief(folder)
  const style = id || b.style
  if (!catalog.some((s) => s.id === style))
    throw Error('Use a three-digit style from node go.cjs styles')
  setupEngine()
  const script = path.join(folder, 'script.txt')
  fs.writeFileSync(script, [b.title, ...b.beats.map((x) => x.caption)].join('\n'))
  launch([
    'cli.mjs',
    'make',
    '--mode',
    'manual',
    '--template',
    style,
    '--content',
    script,
    '--ratio',
    b.format === 'wide' ? '16:9' : '9:16',
    '--duration',
    String(b.duration),
    '--guidance-lang',
    'en',
  ])
  console.log(
    'Give the resulting PROMPT.md and your project brief to your coding agent. See docs/advanced.md.',
  )
}
function custom(folder, flags) {
  if (!flags.custom) return
  const scene = require(path.join(folder, 'scene.cjs'))
  if (typeof scene !== 'function') throw Error('scene.cjs must export a drawing function.')
  return scene
}
async function build(folder, quality, flags) {
  const out = await require('./src/render.cjs').render(folder, quality, custom(folder, flags))
  console.log(
    'Passed automated checks. Watch the MP4 and listen before sharing.\n' +
      path.join(out, 'video.mp4'),
  )
  const { stiff } = JSON.parse(fs.readFileSync(path.join(out, 'checks.json'), 'utf8'))
  if (stiff.length)
    console.log('Looks stiff. Add a cut or new action unless you planned it: ' + stiff.join(', '))
  console.log(
    'Recheck with node go.cjs check ' + path.relative(projects, out).split(path.sep).join('/'),
  )
}
async function start(opts, samples, ask) {
  if (!Object.hasOwn(types, opts.type)) throw Error('Choose ' + Object.keys(types).join(', '))
  const folder = create(opts.type)
  const refs = inspect(samples, folder)
  if (ask) {
    const defaults = types[opts.type]
    const title = await ask('Title [' + defaults.title + '] ')
    if (title) opts.title = title
    console.log('Starter script\n' + defaults.lines.join(' | '))
    const script = await ask('Enter captions separated by | or press Enter for the starter ')
    if (script) opts.lines = script.split('|')
    const auto = draft(opts, refs)
    const fmt = await ask('Format vertical or wide [' + auto.format + '] ')
    if (fmt) opts.format = fmt
    const seconds = await ask('Length in seconds [' + auto.duration + '] ')
    if (seconds) opts.duration = seconds
  }
  const b = draft(opts, refs)
  writeJSON(path.join(folder, 'brief.json'), b)
  const id = path.basename(folder)
  console.log('Project ' + id + ' · ' + b.format + ' · ' + b.duration + 's · ' + b.accent)
  console.log(path.join(folder, 'brief.json'))
  require('./src/render.cjs').proof(folder)
  console.log('Review ' + path.join(folder, 'proof.png'))
  if (ask) {
    const answer = await ask(
      'Choose draft, hd, full, smooth, voice (draft with Python and model downloads), design, or stop [draft] ',
    )
    if (answer === 'stop') return
    if (answer === 'design') {
      const term = await ask('Search the style library by keyword ')
      styles(term)
      return design(folder, await ask('Style number [' + b.style + '] '))
    }
    if (answer === 'voice') narrate(folder)
    opts.quality = answer === 'voice' ? 'draft' : answer || 'draft'
  }
  if (opts.quality) await build(folder, opts.quality, opts)
}
function styles(term = '') {
  const matches = catalog.filter((s) =>
    [s.name_en, s.blurb_en, s.genre_en, s.id].join(' ').toLowerCase().includes(term.toLowerCase()),
  )
  for (const s of matches) console.log(s.id + '  ' + s.name_en + ' — ' + s.blurb_en)
  if (!matches.length) console.log('No matching style. Try a shorter search.')
}
async function menu() {
  const input = createInterface({
    input: process.stdin,
    output: process.stdout,
    crlfDelay: Infinity,
  })
  const lines = input[Symbol.asyncIterator]()
  async function ask(q) {
    process.stdout.write(q)
    const line = await lines.next()
    if (line.done) throw Error('Input ended. For an unattended run use node go.cjs demo.')
    return line.value.trim()
  }
  try {
    console.log('\nREEL STUDIO\nWhat would you like to make?')
    const keys = Object.keys(types)
    keys.forEach((key, i) => console.log('  ' + (i + 1) + '  ' + types[key].name))
    const last = String(keys.length + 1)
    console.log('  ' + last + '  Open the advanced studio in a browser')
    const answer = await ask('Choose a number [1] ')
    if (answer === last) {
      setupEngine()
      return launch(['server/server.mjs'])
    }
    const type = keys[Number(answer || 1) - 1]
    if (!type) throw Error('Choose a number from 1 through ' + last + '.')
    const sample = await ask('Local sample video paths separated by ; or press Enter to skip ')
    await start(
      { type },
      sample
        .split(';')
        .map((s) => s.trim())
        .filter(Boolean),
      ask,
    )
  } finally {
    input.close()
  }
}
async function main() {
  if (Number(process.versions.node.split('.')[0]) < 22)
    throw Error('Install Node.js 22 or newer, with npm.')
  const {
    positionals: [cmd, ...args],
    values: flags,
  } = parseArgs({
    allowPositionals: true,
    options: {
      device: { type: 'string' },
      sample: { type: 'string', multiple: true },
      quality: { type: 'string' },
      title: { type: 'string' },
      lines: { type: 'string' },
      duration: { type: 'string' },
      format: { type: 'string' },
      custom: { type: 'boolean' },
      fit: { type: 'boolean' },
      help: { type: 'boolean' },
      go: { type: 'boolean' },
      hardware: { type: 'boolean' },
    },
  })
  if (cmd === 'help' || flags.help) return console.log(usage)
  if (cmd === 'styles') return styles(args.join(' '))
  if (cmd === 'studio') {
    setupEngine()
    return launch(['server/server.mjs'])
  }
  if (cmd === 'clip') {
    // Plans only, unless --go is given. Needs FAL_KEY to send anything.
    const { submit } = require('./src/clips.cjs')
    const job = JSON.parse(fs.readFileSync(args[0], 'utf8').replace(/^\uFEFF/, ''))
    const ledger = path.join(projects, 'clips-ledger.jsonl')
    fs.mkdirSync(projects, { recursive: true })
    const out = await submit(job, { go: !!flags.go, ledger })
    return console.log(JSON.stringify(out, null, 2))
  }
  if (cmd === 'character' || cmd === 'storyboard' || cmd === 'clip-get') {
    const characters = require('./src/characters.cjs')
    const file = path.join(projects, 'characters.json')
    fs.mkdirSync(projects, { recursive: true })
    const print = (data) => console.log(JSON.stringify(data, null, 2))
    if (cmd === 'clip-get') {
      if (!process.env.FAL_KEY) throw Error('Set FAL_KEY in your local environment.')
      return print(await require('./src/clips.cjs').result(args[0], args[1]))
    }
    if (cmd === 'character') {
      if (args[0] === 'add') return print(characters.add(file, args[1], args[2]))
      return print(characters.load(file))
    }
    const data = JSON.parse(fs.readFileSync(args[0], 'utf8').replace(/^\uFEFF/, ''))
    const board = require('./src/storyboard.cjs').storyboard(data, characters.load(file))
    if (!flags.go) return print({ status: 'planned', note: 'Nothing sent. Re-run with --go to spend ' + board.total + '.', ...board })
    const { submit } = require('./src/clips.cjs')
    const ledger = path.join(projects, 'clips-ledger.jsonl')
    for (const [i, shot] of board.plans.entries()) {
      const out = await submit({ ...shot, input: data.input }, { go: true, ledger })
      console.log('Shot ' + (i + 1) + ' submitted: ' + out.request_ids[0])
    }
    return
  }
  if (!fs.existsSync(path.join(__dirname, 'node_modules', '@napi-rs', 'canvas')) ||
    !fs.existsSync(path.join(__dirname, 'node_modules', 'puppeteer-core'))) install(__dirname)
  if (cmd === 'ui') return require('./studio/server.cjs').start()
  if (!cmd || cmd === 'go') return menu()
  if (cmd === 'doctor' || cmd === 'setup') {
    const { ffmpeg, ffprobe, run } = require('./src/media.cjs')
    console.log('Node ' + process.version + ' · Canvas loaded · ' + catalog.length + ' HTML styles · ' +
      require('./orbit/styles.json').length + ' C++ styles')
    for (const tool of [ffmpeg, ffprobe])
      console.log(run(tool, ['-version']).toString().split('\n')[0])
    if (flags.hardware || cmd === 'setup') {
      const os = require('node:os')
      console.log(os.type(), os.release(), os.arch(), '·', os.cpus()[0]?.model || 'CPU',
        '·', os.availableParallelism(), 'available threads ·', Math.round(os.totalmem()/2**30), 'GiB RAM')
      const { gpu, paint } = require('./orbit/backend.cjs')
      paint(require('@napi-rs/canvas').createCanvas(90, 160), 1)
      console.log('Orbit CPU frame ready.')
      let device
      try {
        device = await gpu(180, 320)
        await device.image(1)
        console.log('Orbit WebGL frame ready ·', device.name, '· Choose Auto.')
      } catch (error) {
        console.log('WebGL check unavailable ·', error.message, '· Choose CPU for Orbit.')
      } finally {
        if (device) await device.close().catch(() => {})
      }
    }
    if (cmd === 'setup') return require('./studio/server.cjs').start()
    return
  }
  if (cmd === 'analyze-local') {
    const dir = locate(args[0])
    return inspect([path.join(dir, 'reference.mp4')], dir)
  }
  if (cmd === 'analyze') {
    if (!args.length) throw Error('Supply at least one local video file.')
    const folder = create('reference')
    inspect(args, folder)
    return console.log(folder)
  }
  if (cmd === 'job') {
    const data = JSON.parse(fs.readFileSync(args[0], 'utf8').replace(/^\uFEFF/, ''))
    const { type, title, format, duration, lines, device } = data
    draft({ type, title, format, duration, lines, device })
    return start({ type, title, format, duration, lines, device, quality: flags.quality }, [], null)
  }
  if (cmd === 'demo') return start({ type: 'story', quality: 'draft' }, [], null)
  if (cmd === 'new')
    return start(
      { ...flags, type: args[0], lines: flags.lines?.split('|') },
      flags.sample || [],
      null,
    )
  if (cmd === 'design') return design(locate(args[0]), args[1])
  if (cmd === 'eleven') return require('./src/speech.cjs').speak(locate(args[0]))
  if (cmd === 'voice') return narrate(locate(args[0]), flags.fit)
  const { proof, check } = require('./src/render.cjs')
  if (cmd === 'check') return console.log(check(locate(args[0], true)))
  if (cmd === 'review') {
    locate(args[0], true)
    const out = await require('./src/review.cjs').review(path.join(projects, args[0]))
    for (const f of out.findings) console.log(`${f.severity} ${f.t ?? '?'}s: ${f.issue} -> ${f.fix}`)
    console.log('Review ' + out.verdict + '. Saved review.json next to the MP4.')
    if (out.verdict === 'fail') process.exitCode = 1
    return
  }
  if (cmd === 'posting') {
    const folder = locate(args[0]),
      file = path.join(folder, 'posting.txt')
    if (!fs.existsSync(file)) {
      fs.writeFileSync(file, require('./src/render.cjs').posting(readBrief(folder)))
      return console.log('Blank card written. Fill every [write] line, then run this again.\n' + file)
    }
    const found = require('./src/posting.cjs').problems(fs.readFileSync(file, 'utf8'))
    if (found.length) throw Error(found.join('\n'))
    return console.log('Posting card passed. Read it aloud before publishing.')
  }
  if (cmd === 'proof' || cmd === 'render') {
    const folder = locate(args[0])
    if (cmd === 'render') return build(folder, flags.quality || 'draft', flags)
    proof(folder, custom(folder, flags))
    return console.log(path.join(folder, 'proof.png'))
  }
  throw Error(usage)
}
main().catch((err) => {
  console.error(err.message)
  process.exitCode = 1
})
