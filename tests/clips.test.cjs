const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { plan, submit, result } = require('../src/clips.cjs')

const job = { model: 'owner/video-model', clips: 2, unitPrice: 0.5, maxCost: 1, prompt: 'a fox on a ridge' }

test('plan refuses missing price, over-cap runs and bad input', () => {
  assert.throws(() => plan({ ...job, unitPrice: undefined }), /unitPrice/)
  assert.throws(() => plan({ ...job, maxCost: 0.5 }), /maxCost/)
  assert.throws(() => plan({ ...job, model: '../x' }), /model id/)
  assert.throws(() => plan({ ...job, clips: 0 }), /1–20/)
  assert.throws(() => plan({ ...job, model: 'owner/..' }), /model id/)
  assert.equal(plan({ ...job, model: 'fal-ai/ltx-2.3/text-to-video/fast' }).cost, 1)
  assert.equal(plan(job).cost, 1)
})

test('without go nothing is sent', async () => {
  let calls = 0
  const r = await submit(job, { fetchImpl: async () => (calls++, new Response('{}')), key: 'k' })
  assert.equal(r.status, 'planned')
  assert.equal(calls, 0)
})

test('go sends one request per clip and writes a ledger line', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'clips-'))
  const ledger = path.join(dir, 'ledger.jsonl')
  let n = 0
  const fetchImpl = async (url, opts) => {
    assert.match(url, /^https:\/\/queue\.fal\.run\/owner\/video-model$/)
    assert.equal(opts.headers.Authorization, 'Key secret')
    return new Response(JSON.stringify({ request_id: 'r' + ++n }), { status: 200 })
  }
  const r = await submit(job, { go: true, fetchImpl, key: 'secret', ledger })
  assert.deepEqual(r.request_ids, ['r1', 'r2'])
  assert.equal(fs.readFileSync(ledger, 'utf8').trim().split('\n').length, 2)
})

test('go without a key stops before any request', async () => {
  await assert.rejects(submit(job, { go: true, fetchImpl: async () => assert.fail('sent'), key: '' }), /FAL_KEY/)
})

test('result polls until completed and reports failures', async () => {
  let s = 0
  const fetchImpl = async (url) => {
    if (url.endsWith('/status')) return new Response(JSON.stringify({ status: s++ < 1 ? 'IN_PROGRESS' : 'COMPLETED' }))
    return new Response(JSON.stringify({ video: { url: 'https://example.com/v.mp4' } }))
  }
  const seen = []
  const out = await result('owner/video-model/text-to-video', 'r1', {
    fetchImpl: (url) => (seen.push(url), fetchImpl(url)),
    wait: 1,
  })
  assert.equal(seen[0], 'https://queue.fal.run/owner/video-model/requests/r1/status')
  assert.equal(out.video.url, 'https://example.com/v.mp4')
  const failing = async (url) =>
    new Response(JSON.stringify(url.endsWith('/status') ? { status: 'COMPLETED', error: 'bad prompt' } : {}))
  await assert.rejects(result('owner/video-model', 'r2', { fetchImpl: failing, wait: 1 }), /bad prompt/)
})
