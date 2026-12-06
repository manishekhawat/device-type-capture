# Roadmap

Ideas under consideration, roughly in priority order. Open an issue to discuss any of them, or to suggest something else.

## Next

- **Feature-flag helpers.** Small adapters that pass `tier`, `deviceTier` and `networkTier` as user attributes to LaunchDarkly, Statsig and GrowthBook, with a documented attribute naming scheme.
- **Media Capabilities signal.** Use `navigator.mediaCapabilities.decodingInfo()` to report whether video at a given resolution decodes smoothly and power-efficiently, and feed it into the `autoplayVideo` hint.
- **Token-free publishing.** Move releases from an `NPM_TOKEN` secret to npm trusted publishing (OIDC).
- **Toolchain refresh.** ESLint 9 flat config, current typescript-eslint and TypeScript, and clearing the Dependabot alerts in development dependencies.

## Later

- **Calibrated thresholds.** Publish guidance (and possibly presets) for thresholds based on real-user data, for example matching tiers to Core Web Vitals outcomes.
- **Benchmark-based GPU option.** An optional integration with detect-gpu for pages where GPU frame rates matter.
- **More framework bindings.** A Vue composable and a Svelte store on top of `createDeviceTierStore`.

## Decided against

- **Battery status.** `navigator.getBattery()` is asynchronous, Chromium-only, and was removed from Firefox and Safari because it was used for fingerprinting. A battery-saver mode is not exposed to the web at all.
