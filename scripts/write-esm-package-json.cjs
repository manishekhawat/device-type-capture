// Marks lib/esm as ES modules so Node loads it with `import`, while the
// package root (and lib/*.js) stays CommonJS for `require`.
const fs = require('fs')
const path = require('path')

const file = path.join(__dirname, '..', 'lib', 'esm', 'package.json')
fs.writeFileSync(file, JSON.stringify({ type: 'module' }, null, 2) + '\n')
