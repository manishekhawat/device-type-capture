#!/usr/bin/env bash
# TEMPORARY: the dependency changes for the toolchain refresh.
set -euo pipefail
npm --version

# Replaced by ESLint 10 flat config with neostandard (same Standard style).
npm uninstall --ignore-scripts --no-audit --no-fund \
  @typescript-eslint/eslint-plugin eslint-config-standard-with-typescript \
  eslint-plugin-import eslint-plugin-n eslint-plugin-promise prettier @types/node

npm install --save-dev --ignore-scripts --no-audit --no-fund \
  eslint@^10 neostandard@latest typescript@~6.0 \
  jest@^30 jest-environment-jsdom@^30 @jest/globals@^30 ts-jest@^29.4 \
  husky@^9 lint-staged@latest semantic-release@latest \
  commitizen@latest cz-conventional-changelog@latest \
  playwright@latest react@latest react-dom@latest vue@latest

# Resolve the whole tree from scratch so old transitive versions (the source
# of most Dependabot alerts) are replaced by current ones.
rm -rf node_modules package-lock.json
npm install --ignore-scripts --no-audit --no-fund

echo '--- prepare script ---'
npm run prepare
echo '--- npm audit ---'
npm audit || true
