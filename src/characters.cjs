const fs = require('node:fs')

// A local cast list. A shot names its characters and their look is added to the prompt.
// shortcut: text only, so faces can drift between shots; add reference images with an image-to-video model.
function load(file) {
  if (!fs.existsSync(file)) return {}
  return JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''))
}
function add(file, name, look) {
  if (typeof name !== 'string' || !/^[a-z][a-z0-9_-]{0,31}$/i.test(name))
    throw Error('Name the character with letters, digits, - or _.')
  if (typeof look !== 'string' || !look.trim() || look.length > 400)
    throw Error('Describe the look in 1–400 characters.')
  const cast = load(file)
  cast[name.toLowerCase()] = look.trim()
  fs.writeFileSync(file, JSON.stringify(cast, null, 2) + '\n')
  return cast
}
function describe(cast, names = []) {
  return names
    .map((name) => {
      const key = String(name).toLowerCase()
      if (!Object.hasOwn(cast, key)) throw Error('Unknown character ' + name + '. Add it with node go.cjs character.')
      return key + ': ' + cast[key].replace(/\.$/, '')
    })
    .join('. ')
}

module.exports = { load, add, describe }
