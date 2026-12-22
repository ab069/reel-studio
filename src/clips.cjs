const fs = require('node:fs')
const path = require('node:path')

// AI clip connector for fal.ai's queue API. Nothing is sent or charged unless the
// caller passes go: true, a key in FAL_KEY, and a credit cap they set.
// shortcut: polls status every few seconds with no backoff; upgrade to webhooks for long batches.
const API = 'https://queue.fal.run/'
const KINDS = ['text', 'image']

function plan(job) {
  const { model, clips, unitPrice, maxCost, prompt } = job
  if (typeof model !== 'string' || !/^[\w-]+(\.[\w-]+)*(\/[\w-]+(\.[\w-]+)*)+$/.test(model))
    throw Error('Use a fal model id such as owner/model.')
  if (!Number.isInteger(clips) || clips < 1 || clips > 20) throw Error('Choose 1–20 clips per run.')
  if (typeof prompt !== 'string' || !prompt.trim() || prompt.length > 2000)
    throw Error('Prompt must have 1–2000 characters.')
  if (!(unitPrice > 0)) throw Error('Set unitPrice (price per clip) from the model page.')
  const cost = Number((clips * unitPrice).toFixed(4))
  if (!(maxCost >= cost)) throw Error('Raise maxCost to at least ' + cost + ' or lower clips.')
  return { model, clips, unitPrice, cost, maxCost, prompt: prompt.trim() }
}

async function submit(job, { go = false, fetchImpl = fetch, key = process.env.FAL_KEY, ledger } = {}) {
  const p = plan(job)
  if (!go) return { status: 'planned', ...p, note: 'Nothing sent. Re-run with go to spend ' + p.cost + '.' }
  if (!key) throw Error('Set FAL_KEY in your local environment.')
  const ids = []
  for (let i = 0; i < p.clips; i++) {
    const r = await fetchImpl(API + p.model, {
      method: 'POST',
      redirect: 'error',
      signal: AbortSignal.timeout(30000),
      headers: { Authorization: 'Key ' + key, 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt: p.prompt, ...(job.input || {}) }),
    })
    if (!r.ok) throw Error('fal returned ' + r.status + ' on clip ' + (i + 1) + '. Nothing else was sent.')
    const data = await r.json()
    ids.push(data.request_id)
    if (ledger) fs.appendFileSync(ledger, JSON.stringify({ at: new Date().toISOString(), model: p.model, request_id: data.request_id, unitPrice: p.unitPrice }) + '\n')
  }
  return { status: 'submitted', request_ids: ids, cost: p.cost }
}

async function result(model, requestId, { fetchImpl = fetch, key = process.env.FAL_KEY, attempts = 60, wait = 5000 } = {}) {
  const headers = { Authorization: 'Key ' + key }
  const base = API + model.split('/').slice(0, 2).join('/') + '/requests/' + requestId
  for (let i = 0; i < attempts; i++) {
    const s = await (await fetchImpl(base + '/status', { headers, redirect: 'error' })).json()
    if (s.status === 'COMPLETED') {
      if (s.error) throw Error('Generation failed: ' + s.error)
      return (await (await fetchImpl(base, { headers, redirect: 'error' })).json())
    }
    await new Promise((r) => setTimeout(r, wait))
  }
  throw Error('Still running after polling. Check request ' + requestId + ' later.')
}

module.exports = { plan, submit, result, KINDS }
