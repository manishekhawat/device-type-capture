import { describe, expect, test } from '@jest/globals'
import {
  createDeviceTierStore,
  createPerformanceMonitor,
  deviceTypeCapture
} from '../index.js'
import type { ObservedPerformance, PerformanceObserverLike } from '../index.js'
import { highEndChrome, lowEndAndroid, safariIPhone, withGlobals } from './fixtures.js'

interface Entry {
  startTime: number
  duration: number
  blockingDuration?: number
}

/** A PerformanceObserver whose entries the test pushes in. */
const fakeObserver = (
  supported: string[]
): {
  Observer: PerformanceObserverLike
  emit: (entries: Entry[]) => void
  observed: Array<{ type: string, buffered?: boolean }>
  disconnected: () => boolean
} => {
  let callback: ((list: { getEntries: () => Entry[] }) => void) | undefined
  const observed: Array<{ type: string, buffered?: boolean }> = []
  let disconnected = false
  class Observer {
    static supportedEntryTypes = supported
    constructor (cb: (list: { getEntries: () => Entry[] }) => void) {
      callback = cb
    }

    observe (options: { type: string, buffered?: boolean }): void {
      observed.push(options)
    }

    disconnect (): void {
      disconnected = true
    }
  }
  return {
    Observer,
    emit: (entries) => callback?.({ getEntries: () => entries }),
    observed,
    disconnected: () => disconnected
  }
}

describe('createPerformanceMonitor', () => {
  test('prefers long animation frames and uses their blocking duration', () => {
    let time = 0
    const fake = fakeObserver(['longtask', 'long-animation-frame'])
    const monitor = createPerformanceMonitor({
      PerformanceObserver: fake.Observer,
      now: () => time
    })
    expect(fake.observed).toEqual([
      { type: 'long-animation-frame', buffered: true }
    ])
    time = 10_000
    fake.emit([
      { startTime: 1000, duration: 400, blockingDuration: 300 },
      { startTime: 5000, duration: 900, blockingDuration: 800 }
    ])
    const observed = monitor.get()
    expect(observed.supported).toBe(true)
    expect(observed.longFrames).toBe(2)
    expect(observed.observedMs).toBe(10_000)
    expect(observed.blockingRatio).toBeCloseTo(0.11)
    expect(observed.tier).toBe('low-end')
  })

  test('falls back to long tasks (blocking beyond 50 ms)', () => {
    let time = 0
    const fake = fakeObserver(['longtask'])
    const monitor = createPerformanceMonitor({
      PerformanceObserver: fake.Observer,
      now: () => time
    })
    expect(fake.observed[0]?.type).toBe('longtask')
    time = 10_000
    fake.emit([{ startTime: 2000, duration: 350 }])
    expect(monitor.get().blockingRatio).toBeCloseTo(0.03)
    expect(monitor.get().tier).toBe('mid-range')
  })

  test('unknown until enough time is observed, then high-end when smooth', () => {
    let time = 1000
    const fake = fakeObserver(['long-animation-frame'])
    const monitor = createPerformanceMonitor({
      PerformanceObserver: fake.Observer,
      now: () => time,
      buffered: false
    })
    time = 4000
    expect(monitor.get().tier).toBe('unknown')
    time = 7000
    expect(monitor.get()).toEqual({
      tier: 'high-end',
      supported: true,
      blockingRatio: 0,
      longFrames: 0,
      observedMs: 6000
    })
  })

  test('old long frames leave the window', () => {
    let time = 0
    const fake = fakeObserver(['long-animation-frame'])
    const monitor = createPerformanceMonitor({
      PerformanceObserver: fake.Observer,
      now: () => time,
      windowMs: 10_000
    })
    time = 9000
    fake.emit([{ startTime: 1000, duration: 2000, blockingDuration: 1900 }])
    expect(monitor.get().tier).toBe('low-end')
    time = 30_000
    expect(monitor.get().longFrames).toBe(0)
    expect(monitor.get().tier).toBe('high-end')
  })

  test('unsupported browsers report unknown', () => {
    for (const Observer of [fakeObserver([]).Observer, undefined]) {
      const monitor = createPerformanceMonitor({
        PerformanceObserver: Observer
      })
      expect(monitor.get()).toEqual({
        tier: 'unknown',
        supported: false,
        blockingRatio: null,
        longFrames: 0,
        observedMs: 0
      })
      monitor.subscribe(() => undefined)()
      monitor.stop()
    }
  })

  test('notifies subscribers when the tier changes, and stops', () => {
    let time = 0
    const fake = fakeObserver(['long-animation-frame'])
    const monitor = createPerformanceMonitor({
      PerformanceObserver: fake.Observer,
      now: () => time,
      checkIntervalMs: 1_000_000
    })
    const seen: string[] = []
    const unsubscribe = monitor.subscribe((o) => seen.push(o.tier))
    time = 10_000
    fake.emit([{ startTime: 100, duration: 100, blockingDuration: 50 }])
    fake.emit([{ startTime: 200, duration: 100, blockingDuration: 50 }])
    fake.emit([{ startTime: 300, duration: 2000, blockingDuration: 1500 }])
    expect(seen).toEqual(['high-end', 'low-end'])
    unsubscribe()
    monitor.stop()
    expect(fake.disconnected()).toBe(true)
  })
})

const observed = (tier: ObservedPerformance['tier']): ObservedPerformance => ({
  tier,
  supported: true,
  blockingRatio: 0,
  longFrames: 0,
  observedMs: 10_000
})

describe('observed performance in deviceTypeCapture', () => {
  test('lowers the tier of a device that is struggling', () => {
    const result = deviceTypeCapture({
      navigator: highEndChrome,
      observed: observed('low-end')
    })
    expect(result.deviceTier).toBe('high-end')
    expect(result.tier).toBe('low-end')
    expect(result.tierLevel).toBe('L')
    expect(result.hints.imageQuality).toBe('low')
    expect(result.observed?.tier).toBe('low-end')
  })

  test('never raises a tier', () => {
    const result = deviceTypeCapture({
      navigator: lowEndAndroid,
      observed: observed('high-end')
    })
    expect(result.tier).toBe('low-end')
  })

  test('decides the tier where the signals cannot (Safari)', () => {
    expect(
      deviceTypeCapture({
        navigator: safariIPhone,
        observed: observed('high-end')
      }).tier
    ).toBe('high-end')
    expect(
      deviceTypeCapture({
        navigator: safariIPhone,
        observed: observed('unknown'),
        unknownAs: 'mid-range'
      }).tier
    ).toBe('mid-range')
  })
})

describe('createDeviceTierStore with a performance monitor', () => {
  test('re-renders when the page starts to struggle', () => {
    let time = 0
    const fake = fakeObserver(['long-animation-frame'])
    withGlobals({ window: {}, document: {} }, () => {
      const store = createDeviceTierStore({
        navigator: highEndChrome,
        performanceMonitor: createPerformanceMonitor({
          PerformanceObserver: fake.Observer,
          now: () => time,
          checkIntervalMs: 1_000_000
        })
      })
      expect(store.getSnapshot().tier).toBe('high-end')
      let notified = 0
      const stop = store.subscribe(() => {
        notified += 1
      })
      time = 10_000
      fake.emit([{ startTime: 100, duration: 3000, blockingDuration: 2500 }])
      expect(notified).toBe(1)
      expect(store.getSnapshot().tier).toBe('low-end')
      expect(store.getSnapshot().observed?.tier).toBe('low-end')
      stop()
    })
  })

  test('an unsupported monitor leaves the tier alone', () => {
    const store = createDeviceTierStore({
      navigator: highEndChrome,
      performanceMonitor: createPerformanceMonitor({
        PerformanceObserver: undefined
      })
    })
    expect(store.getSnapshot().tier).toBe('high-end')
    expect(store.getSnapshot().observed?.supported).toBe(false)
  })
})
