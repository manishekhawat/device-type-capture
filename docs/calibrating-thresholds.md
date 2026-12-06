# Calibrating thresholds with real-user data

The default thresholds are reasonable starting points, not facts about your users. A `low-end` tier is only useful if the users in it actually have a worse experience. This guide shows how to check that with your own field data and adjust the thresholds.

There are no published presets yet: presets need real-user data from many sites, and this guide is the first step towards collecting it. If you calibrate on your own traffic, consider sharing the resulting thresholds (and traffic profile) in an issue.

## 1. Collect signals and outcomes together

Send the raw signals and the tiers with your Core Web Vitals, from the same page view. Send raw signals, not just tiers, so you can re-classify later without new data.

```ts
import { onINP, onLCP } from 'web-vitals'
import { deviceTypeCapture } from '@techbana/device-type-capture'

const device = deviceTypeCapture()
const base = {
  tier: device.tier,
  cores: device.tierDetails.cpu,
  memoryGB: device.tierDetails.ram,
  effectiveType: device.tierDetails.connection,
  rtt: device.tierDetails.connectionRTT,
  saveData: device.tierDetails.saveDataMode
}

onLCP(({ value }) => analytics.send({ ...base, metric: 'LCP', value }))
onINP(({ value }) => analytics.send({ ...base, metric: 'INP', value }))
```

Keep the data coarse (no user agent, no identifiers beyond what your analytics already holds), and check it against your consent setup.

## 2. Look at outcomes per signal value

For each metric, compute the 75th percentile (the value Core Web Vitals are judged on) per bucket:

| Bucket                 | p75 LCP | p75 INP | Share of views |
| ---------------------- | ------- | ------- | -------------- |
| memory 0.5 to 1 GB     |         |         |                |
| memory 2 GB            |         |         |                |
| memory 4 GB            |         |         |                |
| memory 8 GB            |         |         |                |
| cores 2 or fewer       |         |         |                |
| cores 4                |         |         |                |
| cores 6 or more        |         |         |                |
| effective type 3g      |         |         |                |
| effective type 4g      |         |         |                |
| no memory signal       |         |         |                |

Fill this in with your own data. In SQL-like terms: `GROUP BY memoryGB, metric` and take the 75th percentile of `value`.

## 3. Move the boundaries to where outcomes change

Pick each boundary at the point where p75 crosses a Core Web Vitals threshold (LCP 2.5 s, INP 200 ms) or where the curve bends:

- If 4 GB devices already fail LCP at p75, raise `lowMaxMemoryGB` to 4.
- If 4-core 8 GB devices behave like 8-core ones, keep `highMinCores` at 4; if they behave like 2-core ones, raise it.
- If `3g` users pass comfortably, the network tier matters less for you than the device tier; you might set `network.lowEffectiveTypes` to `['slow-2g']`.

Then pass the result:

```ts
deviceTypeCapture({
  thresholds: {
    device: { lowMaxMemoryGB: 4, highMinCores: 6, highMinMemoryGB: 8 },
    network: { lowEffectiveTypes: ['slow-2g'] }
  }
})
```

Use `classifySignals(signals, { thresholds })` to re-classify the stored raw signals offline and compare candidate thresholds before shipping them.

## 4. Check the result

A useful tiering has clearly separated outcomes: p75 LCP and INP should get worse from `high-end` to `mid-range` to `low-end`, and each tier should hold enough traffic to matter. Recheck every few months; the device mix of your audience changes.

## Unknown devices

Safari and Firefox expose neither memory nor network information, so many of their users are `unknown`. Look at their outcomes separately (the "no memory signal" row) and choose `unknownAs` from that: if they behave like your mid-range users, `unknownAs: 'mid-range'` is the honest default.
