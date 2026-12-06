# Roadmap

Ideas under consideration. Open an issue to discuss any of them, or to suggest something else.

## Next

- **Published threshold presets.** Collect calibrated thresholds from sites that follow the [calibration guide](./docs/calibrating-thresholds.md) and publish presets per audience type, with the data behind them.
- **Upstream advisories.** The remaining `npm audit` findings are in development tooling only: a copy of npm bundled inside `@semantic-release/npm`, and an older `glob` used by Jest's coverage tooling. Both clear when those packages update; Dependabot will propose the updates.
- **Remove the `NPM_TOKEN` fallback** once the first release through npm trusted publishing has succeeded.

## Later

- **More framework bindings.** Solid and Angular signals on top of `createDeviceTierStore`.
- **Video hints per format.** Check several video formats in one call and suggest the best one to serve.

## Done

- Feature-flag helpers for LaunchDarkly, Statsig and GrowthBook, with a documented attribute naming scheme.
- Media Capabilities signal (`deviceTypeCaptureAsync`), feeding the autoplay hint.
- npm trusted publishing (OIDC) for releases, with provenance.
- Toolchain refresh: ESLint 10 flat config with neostandard, TypeScript 6.0, Jest 30, Husky 9, semantic-release 25; a fresh lockfile cleared most Dependabot alerts.
- Calibration guide for thresholds based on real-user data and Core Web Vitals.
- detect-gpu integration (`gpuFromDetectGpu` and the `gpu` option).
- Vue composable and Svelte store.

## Decided against

- **Battery status.** `navigator.getBattery()` is asynchronous, Chromium-only, and was removed from Firefox and Safari because it was used for fingerprinting. A battery-saver mode is not exposed to the web at all.
