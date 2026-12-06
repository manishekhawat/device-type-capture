# @techbana/device-type-capture

Classify the user's device and network as **low-end**, **mid-range** or **high-end** from CPU cores, memory, effective connection type and Save-Data, so you can serve a lighter experience to constrained users, segment A/B tests, or gate features.

- Works in the **browser**, in **web workers**, and on the **server** from Client Hints request headers.
- Reports **device** and **network** tiers separately, plus a combined tier and a **confidence** level, and says `unknown` instead of guessing when a browser does not expose the signals.
- Turns tiers and user preferences (Save-Data, reduced motion, reduced data) into concrete **hints**: image quality, image density, animations, autoplay, prefetch.
- Optional **GPU tier** from the WebGL renderer, and a **React hook** that is safe for server rendering.
- Configurable thresholds, typed results, no runtime dependencies, ESM and CommonJS builds, about 4 KB minified and gzipped for the whole API.
- Privacy-aware: identifying fields (user agent, language, screen, GPU name) are opt-in.

## Installation

```sh
npm i @techbana/device-type-capture
```

## Usage

### In the browser

```ts
import { deviceTypeCapture } from '@techbana/device-type-capture'

const { tier, deviceTier, networkTier, confidence } = deviceTypeCapture()

if (tier === 'low-end') {
  // Smaller images, no autoplay video, fewer third-party scripts...
}
```

Example result on a Chromium desktop:

```json
{
  "tier": "high-end",
  "tierLevel": "H",
  "deviceTier": "high-end",
  "networkTier": "high-end",
  "confidence": "high",
  "runtime": "browser",
  "timestamp": 1765032000000,
  "preferences": { "reducedMotion": false, "reducedData": null },
  "hints": {
    "imageQuality": "high",
    "maxImageDensity": 3,
    "animations": "full",
    "autoplayVideo": true,
    "prefetch": true
  },
  "tierDetails": {
    "cpu": 8,
    "ram": 8,
    "connection": "4g",
    "connectionRTT": 50,
    "connectionDownlink": 10,
    "saveDataMode": false
  }
}
```

### React to network changes

```ts
import { onNetworkChange } from '@techbana/device-type-capture'

const stop = onNetworkChange(({ tier }) => {
  document.documentElement.classList.toggle('lite', tier === 'low-end')
})
// later: stop()
```

The listener only fires where the Network Information API exists (Chromium-based browsers). Elsewhere `onNetworkChange` is a safe no-op.

### Hints and user preferences

Every result carries `hints`, so you do not have to turn tiers into decisions yourself:

```ts
const { hints } = deviceTypeCapture()

img.src = imageUrl({ quality: hints.imageQuality, dpr: Math.min(devicePixelRatio, hints.maxImageDensity) })
if (hints.animations === 'none') disableMotion()
if (hints.autoplayVideo) video.play()
if (hints.prefetch) prefetchNextPage()
```

User preferences always win over the tier: Save-Data or `prefers-reduced-data` gives low image quality and no autoplay or prefetch even on a high-end device, and `prefers-reduced-motion` turns animations off. The preferences themselves are in `result.preferences` (`null` where the browser cannot tell). Use `getHints()` to compute hints from your own inputs.

| Hint              | `low-end` | `mid-range` | `high-end` | `unknown` |
| ----------------- | --------- | ----------- | ---------- | --------- |
| `imageQuality`    | `low`     | `medium`    | `high`     | `medium`  |
| `maxImageDensity` | 1         | 2           | 3          | 2         |
| `animations`      | `reduced` | `full`      | `full`     | `full`    |
| `autoplayVideo`   | no        | no          | yes        | no        |
| `prefetch`        | no        | yes         | yes        | no        |

A low-end network also turns off autoplay and prefetch, and a low-end GPU (with `includeGpu`) reduces animations.

### GPU tier (opt-in)

```ts
const { gpu } = deviceTypeCapture({ includeGpu: true })
// { renderer: 'ANGLE (Apple, ANGLE Metal Renderer: Apple M2, ...)', vendor: '...', tier: 'high-end' }
```

The tier is a heuristic from the WebGL renderer name: software renderers and old mobile GPUs are `low-end`, discrete desktop GPUs, Apple silicon and recent flagship mobile GPUs are `high-end`, anything else recognisable is `mid-range`, and masked names (Safari reports `Apple GPU`) are `unknown`. It is reported separately and does not change `tier`. Creating a WebGL context costs a few milliseconds, so the result is cached. For frame-rate benchmarks per GPU model, use [detect-gpu](https://github.com/pmndrs/detect-gpu) (see the comparison below).

### React

A React 18+ hook ships as a separate entry point; React is an optional peer dependency:

```tsx
import { useDeviceTier } from '@techbana/device-type-capture/react'

export function Hero () {
  const { tier, hints } = useDeviceTier({ unknownAs: 'mid-range' })
  return hints.autoplayVideo ? <HeroVideo /> : <HeroImage quality={hints.imageQuality} />
}
```

It re-renders when the network changes and is built on `useSyncExternalStore`, so server rendering and hydration match. By default the server render and hydration use an all-`unknown` result, then the client updates to the real one. To render the right tier on the server, compute it from the request and pass it down:

```tsx
// Server: const serverResult = deviceTypeCaptureFromHeaders(request.headers)
const { tier } = useDeviceTier({ serverResult })
```

Options are read on the first render only. `createDeviceTierStore()` exposes the same store for other frameworks that use the `subscribe`/`getSnapshot` contract.

### On the server (SSR, edge middleware)

On a server the global `navigator` (present in Node 21+, Deno, Bun and edge runtimes) describes the server, so `deviceTypeCapture()` returns `runtime: 'server'` and `unknown` tiers. Use the request's Client Hints instead:

```ts
import {
  ACCEPT_CH,
  deviceTypeCaptureFromHeaders
} from '@techbana/device-type-capture'

// Node: req.headers. Fetch / edge runtimes: request.headers.
const { tier } = deviceTypeCaptureFromHeaders(req.headers)

// Ask Chromium browsers to send memory and network hints on later requests.
res.setHeader('Accept-CH', ACCEPT_CH)
res.setHeader('Vary', ACCEPT_CH)
```

Client Hints are only sent over HTTPS, mostly by Chromium-based browsers, and usually not on the very first request. CPU cores are never sent, so server-side results lean on memory, network and Save-Data. See [`examples/server.mjs`](./examples/server.mjs).

### Feature flags and A/B tests

Pass the tier to your flagging tool as a user attribute, and decide what an `unknown` device should get:

```ts
const { tier } = deviceTypeCapture({ unknownAs: 'mid-range' })

flags.identify({ key: userId, custom: { deviceTier: tier } })
```

Use `deviceTier` rather than `tier` for anything that should stay stable across a session, because the network part changes as users move between networks.

## How the tier is decided

| Tier        | Device (CPU and memory)                                                                        | Network                                                         |
| ----------- | ---------------------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| `low-end`   | 2 cores or fewer, **or** 2 GB memory or less                                                   | `slow-2g` or `2g`, RTT of 1400 ms or more, or Save-Data is on   |
| `mid-range` | anything in between                                                                            | `3g`, or RTT between 270 and 1400 ms                            |
| `high-end`  | 4 cores or more **and** 6 GB memory or more (memory alone when cores are unknown, e.g. server) | `4g`, or RTT of 270 ms or less                                  |
| `unknown`   | no signals, or only a core count above 2 (Safari, Firefox)                                     | no Network Information API and no Save-Data                     |

The combined `tier` is the **lower** of the two when both are known, because either a slow device or a slow network is a reason to serve less. If only the device is known, it is used. If only the network is known, a low-end network still makes the tier `low-end`; otherwise the tier is `unknown`, because a fast network says nothing about the device.

`confidence` counts the key signals available: CPU cores, memory and network (`high` = all three, `medium` = two, `low` = one, `none`).

Every threshold can be changed:

```ts
deviceTypeCapture({
  thresholds: {
    device: { highMinCores: 6, highMinMemoryGB: 8 },
    network: { saveDataIsLow: false }
  }
})
```

## Browser support

| Signal                                  | Chrome, Edge, Opera, Samsung Internet | Firefox | Safari |
| --------------------------------------- | ------------------------------------- | ------- | ------ |
| CPU cores (`hardwareConcurrency`)       | Yes                                   | Yes     | Yes    |
| Memory (`deviceMemory`)                 | Yes, rounded                          | No      | No     |
| Network (`connection`), `onNetworkChange` | Yes                                 | No      | No     |
| Save-Data                               | Yes                                   | No      | No     |
| `prefers-reduced-motion`                | Yes                                   | Yes     | Yes    |
| `prefers-reduced-data`                  | Not yet                               | Not yet | Not yet |
| GPU renderer name (`includeGpu`)        | Yes                                   | Yes     | Masked (`Apple GPU`) |

So on Firefox and Safari a device with more than 2 cores is reported as `unknown` with `confidence: 'low'`. Choose what that means for you with `unknownAs`.

This table is checked on every pull request: the CI runs the built package in real Chromium, Firefox and WebKit, in a page and in a web worker.

## API

| Export                                           | Description                                                                                       |
| ------------------------------------------------ | ------------------------------------------------------------------------------------------------- |
| `deviceTypeCapture(options?)`                    | Classify the current device and network.                                                          |
| `deviceTypeCaptureFromHeaders(headers, options?)` | Classify a request from Client Hints headers (Fetch `Headers` or a plain object).                |
| `onNetworkChange(listener, options?)`            | Call `listener` with a fresh result on every network change. Returns an unsubscribe function.     |
| `classifySignals(signals, options?)`             | Classify signals you collected yourself, for example from analytics. Pure, reads no globals.      |
| `getHints(input)`                                | Hints from a tier, network tier, Save-Data, preferences and optional GPU tier. Pure.              |
| `classifyGpu(renderer)`, `detectGpu()`           | GPU tier from a renderer string, or detect it through WebGL (cached; `null` without WebGL).        |
| `preferencesFromMatchMedia(matchMedia)`, `preferencesFromHeaders(headers)` | Reduced motion and reduced data from media queries or Client Hints.       |
| `useDeviceTier(options?)`, `createDeviceTierStore(options?)` | From `@techbana/device-type-capture/react`. See [React](#react).                        |
| `parseUserAgent(ua)`, `detectBrowser(ua, uaData?)` | Browser name, version, platform and mobile flag, preferring User-Agent Client Hints.            |
| `detectRuntime()`                                | `'browser'`, `'worker'` or `'server'`.                                                            |
| `DEFAULT_THRESHOLDS`, `ACCEPT_CH`                | The default thresholds, and the `Accept-CH` value to send from a server.                          |

Options for `deviceTypeCapture`:

| Option              | Default      | Description                                                                                       |
| ------------------- | ------------ | ------------------------------------------------------------------------------------------------- |
| `thresholds`        | see above    | Partial overrides for `device` and `network` thresholds.                                          |
| `unknownAs`         | none         | Report this tier instead of `unknown` in `tier` and `tierLevel`. `deviceTier` and `networkTier` stay raw. |
| `includeClientInfo` | `false`      | Also return `clientInfo` (user agent, language, platform, mobile, browser, screen size).          |
| `includeGpu`        | `false`      | Also return `gpu` (WebGL renderer, vendor and a heuristic tier). Browser and worker only.        |
| `matchMedia`        | global       | Use another `matchMedia`, for tests.                                                              |
| `navigator`         | global       | Use another navigator-like object, for tests or iframes.                                          |
| `screen`            | global       | Use another screen-like object.                                                                   |
| `now`               | `Date.now`   | Clock for `timestamp`.                                                                            |

All result and option types are exported (`Tier`, `DeviceTypeCaptureResult`, `DeviceTypeCaptureOptions`, `Signals`, …).

## Privacy

By default the result contains only coarse capability data: core count, rounded memory, connection quality and Save-Data. `includeClientInfo: true` adds the user agent, language and screen size, and `includeGpu: true` adds the GPU renderer name; together these are a known fingerprinting surface. The library never reads battery status: that API was removed from Firefox and Safari for fingerprinting reasons. If you send results to analytics, check that this matches your consent and data protection obligations (for example GDPR or India's DPDP Act), and prefer sending only `tier`, `deviceTier` and `networkTier`.

## Comparison

| | This package | [detect-gpu](https://github.com/pmndrs/detect-gpu) | [react-adaptive-hooks](https://github.com/GoogleChromeLabs/react-adaptive-hooks) |
| --- | --- | --- | --- |
| Answers | Device, network and combined tier, confidence, hints | GPU tier 0 to 3 and estimated fps | Raw signals, one hook each |
| Signals | CPU, memory, effective type, RTT, Save-Data, reduced motion and data, optional GPU name | GPU only | Effective type, Save-Data, CPU, memory, media decoding capabilities |
| GPU method | Name heuristic, no network request | Benchmark data, loaded from a CDN by default or self-hosted | None |
| Server side | Client Hints headers, SSR-safe hook | Returns an `SSR` type | Initial values you pass in |
| Frameworks | Any; React hook included | Any | React only |

They combine well: use detect-gpu when GPU frame rates matter (3D, WebGL-heavy pages), and this package for the overall decision of how much to load.

## Upgrading from v2

- `tier` can now be `unknown` (and `tierLevel` `'unknown'`) in browsers, instead of falling back to `mid-range` when signals are missing, as on Safari and Firefox. Pass `unknownAs: 'mid-range'` to keep the old behaviour for those devices.
- The tier rules changed: a fast network no longer makes a weak device high-end, and 2 GB of memory on its own is now low-end. Use `deviceTier` and `networkTier` to see each part.
- `clientInfo` is only returned with `includeClientInfo: true`. In it, `browserVersion` is `null` instead of `'Unknown'`, and Edge, Opera, Samsung Internet, and Chrome and Firefox on iOS are now detected correctly.
- Missing values in `tierDetails` are `null` (previously `0` on the server, or `undefined`).
- On the server the result has `runtime: 'server'` and no `clientInfo` (previously `{ node: true, nodeVersion }`). Use `deviceTypeCaptureFromHeaders` there.
- Node 18 or later is required for the build tooling; the library itself runs in any ES2018 environment.

## Roadmap

See [ROADMAP.md](./ROADMAP.md).

## Contributing

Development happens in the open on GitHub, and bug fixes and improvements are welcome. Please read the [Code of Conduct](./CODE_OF_CONDUCT.md) and the [contributing guide](./CONTRIBUTING.md), and look at the [good first issues](https://github.com/manishekhawat/device-type-capture/labels/good%20first%20issue).

## License

[MIT](./LICENSE)
