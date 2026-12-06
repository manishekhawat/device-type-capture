import { describe, expect, test } from '@jest/globals'
import { createDeviceTierStore, onNetworkChange } from '../index.js'
import type { DeviceTypeCaptureResult } from '../index.js'
import { FakeConnection, highEndChrome } from './fixtures.js'

const wait = async (ms: number): Promise<void> =>
  await new Promise((resolve) => setTimeout(resolve, ms))

describe('onNetworkChange options', () => {
  test('delayMs reports once, after the network settles', async () => {
    const connection = new FakeConnection()
    const seen: string[] = []
    const stop = onNetworkChange((r) => seen.push(r.networkTier), {
      navigator: { ...highEndChrome, connection },
      delayMs: 40
    })
    connection.change('3g', 400)
    connection.change('4g', 60)
    connection.change('2g', 1800)
    expect(seen).toEqual([])
    await wait(80)
    expect(seen).toEqual(['low-end'])
    stop()
  })

  test('unsubscribing cancels a pending report', async () => {
    const connection = new FakeConnection()
    const seen: string[] = []
    const stop = onNetworkChange((r) => seen.push(r.networkTier), {
      navigator: { ...highEndChrome, connection },
      delayMs: 30
    })
    connection.change('2g', 1800)
    stop()
    await wait(60)
    expect(seen).toEqual([])
  })

  test('onlyWhenTierChanges ignores changes that decide nothing new', () => {
    const connection = new FakeConnection()
    const seen: DeviceTypeCaptureResult[] = []
    const stop = onNetworkChange((r) => seen.push(r), {
      navigator: { ...highEndChrome, connection },
      onlyWhenTierChanges: true
    })
    connection.change('4g', 80)
    connection.change('4g', 120)
    expect(seen).toHaveLength(0)
    connection.change('3g', 400)
    connection.change('3g', 500)
    connection.change('4g', 50)
    expect(seen.map((r) => r.networkTier)).toEqual(['mid-range', 'high-end'])
    stop()
  })
})

describe('createDeviceTierStore', () => {
  test('only notifies when a decision changes', () => {
    const connection = new FakeConnection()
    const store = createDeviceTierStore({
      navigator: { ...highEndChrome, connection }
    })
    const before = store.getSnapshot()
    let notified = 0
    const stop = store.subscribe(() => {
      notified += 1
    })
    connection.change('4g', 90)
    expect(notified).toBe(0)
    expect(store.getSnapshot()).toBe(before)
    connection.change('3g', 400)
    expect(notified).toBe(1)
    stop()
  })

  test('networkChangeDelayMs waits for a stable network', async () => {
    const connection = new FakeConnection()
    const store = createDeviceTierStore({
      navigator: { ...highEndChrome, connection },
      networkChangeDelayMs: 30
    })
    store.getSnapshot()
    let notified = 0
    const stop = store.subscribe(() => {
      notified += 1
    })
    connection.change('2g', 1800)
    connection.change('4g', 50)
    await wait(60)
    // It flipped and came back: nothing to report.
    expect(notified).toBe(0)
    expect(store.getSnapshot().tier).toBe('high-end')
    stop()
  })
})
