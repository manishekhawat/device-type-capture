import neostandard, { resolveIgnoresFromGitignore } from 'neostandard'

export default [
  ...neostandard({
    ts: true,
    env: ['browser', 'node'],
    ignores: [...resolveIgnoresFromGitignore(), 'lib/**', 'coverage/**']
  })
]
