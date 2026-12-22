const { plan } = require('./clips.cjs')
const { describe } = require('./characters.cjs')

// Turns a shot list into one clip plan per shot, with the total cost checked before anything is sent.
// shortcut: plans a single model and price for every shot; mixed models need one plan per model.
function storyboard(board, cast = {}) {
  const { model, unitPrice, maxCost, shots, style = '' } = board
  if (!Array.isArray(shots) || shots.length < 1 || shots.length > 40) throw Error('Use 1–40 shots.')
  const plans = shots.map((shot, i) => {
    if (typeof shot.prompt !== 'string' || !shot.prompt.trim()) throw Error('Shot ' + (i + 1) + ' needs a prompt.')
    return plan({
      model,
      clips: 1,
      unitPrice,
      maxCost: unitPrice,
      prompt: [style.trim(), describe(cast, shot.cast), shot.prompt.trim()]
        .filter(Boolean)
        .map((part) => part.replace(/\.$/, ''))
        .join('. '),
    })
  })
  const total = Number(plans.reduce((sum, p) => sum + p.cost, 0).toFixed(4))
  if (!(maxCost >= total)) throw Error('Storyboard costs ' + total + ', above maxCost ' + maxCost + '.')
  return { model, shots: plans.length, total, plans }
}

module.exports = { storyboard }
