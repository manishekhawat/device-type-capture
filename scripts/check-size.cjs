// Fails if the gzipped ES module build grows past its budget. Each entry
// point is measured as every file it can load, concatenated and gzipped,
// before minification, so it is an upper bound on what a bundler ships.
const fs = require('fs')
const path = require('path')
const zlib = require('zlib')

const dir = path.join(__dirname, '..', 'lib', 'esm')
const BUDGETS = {
  'index.js': 10.5 * 1024,
  'react.js': 10.75 * 1024,
  'vue.js': 10.75 * 1024,
  'svelte.js': 10.75 * 1024
}

const gzipSize = (files) =>
  zlib.gzipSync(
    Buffer.concat(files.map((file) => fs.readFileSync(path.join(dir, file)))),
    { level: 9 }
  ).length

// Follow relative imports to find every file an entry point loads.
const closure = (entry, seen = new Set()) => {
  if (seen.has(entry)) return seen
  seen.add(entry)
  const source = fs.readFileSync(path.join(dir, entry), 'utf8')
  for (const match of source.matchAll(/from\s+'\.\/([\w.-]+\.js)'/g)) {
    closure(match[1], seen)
  }
  return seen
}

let failed = false
for (const [entry, budget] of Object.entries(BUDGETS)) {
  const files = [...closure(entry)]
  const size = gzipSize(files)
  const ok = size <= budget
  failed ||= !ok
  console.log(
    `${ok ? 'ok  ' : 'FAIL'} ${entry}: ${(size / 1024).toFixed(2)} KB gzipped ` +
      `(budget ${(budget / 1024).toFixed(2)} KB, ${files.length} files)`
  )
}
if (failed) process.exit(1)
