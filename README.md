# @techbana/device-type-capture

Classify the user's device and network as **low-end**, **mid-range** or **high-end** from CPU cores, memory, effective connection type and Save-Data, so you can serve a lighter experience to constrained users, segment A/B tests, or gate features.

- Works in the **browser**, in **web workers**, and on the **server** from Client Hints request headers.
- Reports **device** and **network** tiers separately, plus a combined tier and a **confidence** level, and says `unknown` instead of guessing when a browser does not expose the signals.
- Configurable thresholds, typed results, no dependencies, ESM and CommonJS builds.
- Privacy-aware: identifying fields (user agent, language, screen) are opt-in.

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

### React hook

The package has no React dependency; a hook is a few lines:

```tsx
import { useEffect, useState } from 'react'
import {
  deviceTypeCapture,
  onNetworkChange,
  type DeviceTypeCaptureResult
} from '@techbana/device-type-capture'

export function useDeviceTier (): DeviceTypeCaptureResult {
  const [result, setResult] = useState(() => deviceTypeCapture())
  useEffect(() => onNetworkChange(setResult), [])
  return result
}
```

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

So on Firefox and Safari a device with more than 2 cores is reported as `unknown` with `confidence: 'low'`. Choose what that means for you with `unknownAs`.

## API

| Export                                           | Description                                                                                       |
| ------------------------------------------------ | ------------------------------------------------------------------------------------------------- |
| `deviceTypeCapture(options?)`                    | Classify the current device and network.                                                          |
| `deviceTypeCaptureFromHeaders(headers, options?)` | Classify a request from Client Hints headers (Fetch `Headers` or a plain object).                |
| `onNetworkChange(listener, options?)`            | Call `listener` with a fresh result on every network change. Returns an unsubscribe function.     |
| `classifySignals(signals, options?)`             | Classify signals you collected yourself, for example from analytics. Pure, reads no globals.      |
| `parseUserAgent(ua)`, `detectBrowser(ua, uaData?)` | Browser name, version, platform and mobile flag, preferring User-Agent Client Hints.            |
| `detectRuntime()`                                | `'browser'`, `'worker'` or `'server'`.                                                            |
| `DEFAULT_THRESHOLDS`, `ACCEPT_CH`                | The default thresholds, and the `Accept-CH` value to send from a server.                          |

Options for `deviceTypeCapture`:

| Option              | Default      | Description                                                                                       |
| ------------------- | ------------ | ------------------------------------------------------------------------------------------------- |
| `thresholds`        | see above    | Partial overrides for `device` and `network` thresholds.                                          |
| `unknownAs`         | none         | Report this tier instead of `unknown` in `tier` and `tierLevel`. `deviceTier` and `networkTier` stay raw. |
| `includeClientInfo` | `false`      | Also return `clientInfo` (user agent, language, platform, mobile, browser, screen size).          |
| `navigator`         | global       | Use another navigator-like object, for tests or iframes.                                          |
| `screen`            | global       | Use another screen-like object.                                                                   |
| `now`               | `Date.now`   | Clock for `timestamp`.                                                                            |

All result and option types are exported (`Tier`, `DeviceTypeCaptureResult`, `DeviceTypeCaptureOptions`, `Signals`, …).

## Privacy

By default the result contains only coarse capability data: core count, rounded memory, connection quality and Save-Data. `includeClientInfo: true` adds the user agent, language and screen size, which together are a known fingerprinting surface. If you send results to analytics, check that this matches your consent and data protection obligations (for example GDPR or India's DPDP Act), and prefer sending only `tier`, `deviceTier` and `networkTier`.

## Upgrading from v2

- `tier` can now be `unknown` (and `tierLevel` `'unknown'`) in browsers, instead of falling back to `mid-range` when signals are missing, as on Safari and Firefox. Pass `unknownAs: 'mid-range'` to keep the old behaviour for those devices.
- The tier rules changed: a fast network no longer makes a weak device high-end, and 2 GB of memory on its own is now low-end. Use `deviceTier` and `networkTier` to see each part.
- `clientInfo` is only returned with `includeClientInfo: true`. In it, `browserVersion` is `null` instead of `'Unknown'`, and Edge, Opera, Samsung Internet, and Chrome and Firefox on iOS are now detected correctly.
- Missing values in `tierDetails` are `null` (previously `0` on the server, or `undefined`).
- On the server the result has `runtime: 'server'` and no `clientInfo` (previously `{ node: true, nodeVersion }`). Use `deviceTypeCaptureFromHeaders` there.
- Node 18 or later is required for the build tooling; the library itself runs in any ES2018 environment.

## Contributing

Development happens in the open on GitHub, and bug fixes and improvements are welcome. Please read the [Code of Conduct](./CODE_OF_CONDUCT.md) and the [contributing guide](./CONTRIBUTING.md), and look at the [good first issues](https://github.com/manishekhawat/device-type-capture/labels/good%20first%20issue).

## License

[MIT](./LICENSE)
