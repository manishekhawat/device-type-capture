# Roadmap

Ideas under consideration. Open an issue to discuss any of them, or to suggest something else.

## Next

- **Live CPU pressure.** Chromium's Compute Pressure API (`PressureObserver`) reports nominal, fair, serious or critical CPU pressure; fold it in alongside measured performance so apps back off while a device is busy or hot.
- **Correct tier on the first request.** `Critical-CH` support and ready-made middleware for Express/Fastify, Next.js and Cloudflare Workers.
- **Calibration helper.** Send signals and Core Web Vitals to analytics in one call (step 1 of the [calibration guide](./docs/calibrating-thresholds.md)).
- **Published threshold presets**, built from calibrated real-user data.

## Later

- **Image helpers.** Turn hints into `srcset`, `sizes` and `loading` values.
- **API reference site.** Generated from the types and published on GitHub Pages.
- **More framework bindings.** Solid and Angular signals on top of `createDeviceTierStore`.
- **Video hints per format.** Check several video formats in one call and suggest the best one to serve.
- **Upstream advisories.** The remaining `npm audit` findings are in development tooling only (npm bundled inside `@semantic-release/npm`, an older `glob` in Jest's coverage tooling) and clear when those packages update.

## Done

- Measured performance: `createPerformanceMonitor` (long frames) lowers or decides the tier, in the bindings too.
- CSS integration: `bindToDocument`, `applyToDocument` and a pre-paint inline script (`getInlineScript`), tested against the library.
- Steadier network updates: `delayMs` and `onlyWhenTierChanges`; the bindings only update when a decision changes.
- Feature-flag helpers for LaunchDarkly, Statsig and GrowthBook.
- Media Capabilities signal, feeding the autoplay hint.
- npm trusted publishing (OIDC) with provenance; no npm token in CI.
- Toolchain refresh: ESLint 10 with neostandard, TypeScript 6.0, Jest 30, Husky 9, semantic-release 25.
- Calibration guide, detect-gpu integration, Vue composable and Svelte store.
- OpenSSF Scorecard.

## Decided against

- **Battery status.** `navigator.getBattery()` is asynchronous, Chromium-only, and was removed from Firefox and Safari because it was used for fingerprinting. A battery-saver mode is not exposed to the web at all.
