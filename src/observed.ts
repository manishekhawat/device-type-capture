import type { Tier } from './types.js'

/** What the page actually experienced, measured from long frames or tasks. */
export interface ObservedPerformance {
  /** `unknown` until enough time has been observed, or where unsupported. */
  tier: Tier
  /** Whether this browser reports long frames or long tasks (Chromium). */
  supported: boolean
  /** Share of the observed time the main thread was blocked, 0 to 1. */
  blockingRatio: number | null
  /** Long frames (or long tasks) in the observed window. */
  longFrames: number
  /** Milliseconds of the window observed so far. */
  observedMs: number
}

export interface ObservedThresholds {
  /** Blocked at least this share of the time is low-end. Default 0.1 (100 ms per second). */
  lowMinBlockingRatio: number
  /** Blocked at least this share of the time is mid-range. Default 0.02 (20 ms per second). */
  midMinBlockingRatio: number
}

interface PerformanceEntryLike {
  startTime: number
  duration: number
  blockingDuration?: number
}

interface PerformanceObserverInstanceLike {
  observe: (options: { type: string, buffered?: boolean }) => void
  disconnect: () => void
}

export interface PerformanceObserverLike {
  new (
    callback: (list: { getEntries: () => PerformanceEntryLike[] }) => void
  ): PerformanceObserverInstanceLike
  supportedEntryTypes?: readonly string[]
}

export interface PerformanceMonitorOptions {
  /** Only the most recent this many milliseconds count. Default 30 000. */
  windowMs?: number
  /** Report `unknown` until this much time is observed. Default 5 000. */
  minObservationMs?: number
  thresholds?: Partial<ObservedThresholds>
  /** Include long frames from before the monitor started (page load). Default true. */
  buffered?: boolean
  /** How often to re-check while someone is subscribed. Default 5 000 ms. */
  checkIntervalMs?: number
  /** For tests: use these instead of the globals. */
  PerformanceObserver?: PerformanceObserverLike
  now?: () => number
}

export interface PerformanceMonitor {
  /** The current measurement. */
  get: () => ObservedPerformance
  /** Called when the observed tier changes. Returns an unsubscribe function. */
  subscribe: (listener: (observed: ObservedPerformance) => void) => () => void
  /** Stop observing and drop all subscribers. */
  stop: () => void
}

export const DEFAULT_OBSERVED_THRESHOLDS: Readonly<ObservedThresholds> =
  Object.freeze({ lowMinBlockingRatio: 0.1, midMinBlockingRatio: 0.02 })

/** Long tasks block the page beyond their first 50 ms. */
const LONG_TASK_BUDGET = 50

interface Blocking {
  end: number
  blocking: number
}

interface MonitorGlobals {
  PerformanceObserver?: PerformanceObserverLike
  performance?: { now?: () => number }
}

/**
 * Measure how often the main thread is blocked, using the Long Animation
 * Frames API where available and Long Tasks otherwise (both Chromium).
 * Hardware signals are proxies; this is what the user actually gets, so a
 * device that looks high-end but struggles shows up as low-end here.
 */
export const createPerformanceMonitor = (
  options: PerformanceMonitorOptions = {}
): PerformanceMonitor => {
  const g = globalThis as unknown as MonitorGlobals
  const Observer = options.PerformanceObserver ?? g.PerformanceObserver
  const now =
    options.now ??
    (() => (typeof g.performance?.now === 'function' ? g.performance.now() : Date.now()))
  const windowMs = options.windowMs ?? 30_000
  const minObservationMs = options.minObservationMs ?? 5_000
  const checkIntervalMs = options.checkIntervalMs ?? 5_000
  const thresholds = { ...DEFAULT_OBSERVED_THRESHOLDS, ...options.thresholds }
  const buffered = options.buffered ?? true

  const types = Observer?.supportedEntryTypes ?? []
  let type: string | null = null
  if (types.includes('long-animation-frame')) type = 'long-animation-frame'
  else if (types.includes('longtask')) type = 'longtask'

  const listeners = new Set<(observed: ObservedPerformance) => void>()
  let entries: Blocking[] = []
  let lastTier: Tier = 'unknown'
  let interval: ReturnType<typeof setInterval> | undefined
  // With buffered entries the observation covers the page since it loaded.
  const startedAt = buffered ? 0 : now()

  const get = (): ObservedPerformance => {
    if (type === null) {
      return {
        tier: 'unknown',
        supported: false,
        blockingRatio: null,
        longFrames: 0,
        observedMs: 0
      }
    }
    const t = now()
    const windowStart = Math.max(startedAt, t - windowMs)
    entries = entries.filter((e) => e.end >= windowStart)
    const observedMs = Math.max(0, t - windowStart)
    const blocked = entries.reduce((sum, e) => sum + e.blocking, 0)
    const blockingRatio =
      observedMs > 0 ? Math.min(1, blocked / observedMs) : null
    let tier: Tier = 'unknown'
    if (blockingRatio !== null && observedMs >= minObservationMs) {
      if (blockingRatio >= thresholds.lowMinBlockingRatio) tier = 'low-end'
      else if (blockingRatio >= thresholds.midMinBlockingRatio) tier = 'mid-range'
      else tier = 'high-end'
    }
    return {
      tier,
      supported: true,
      blockingRatio,
      longFrames: entries.length,
      observedMs
    }
  }

  const check = (): void => {
    if (listeners.size === 0) return
    const observed = get()
    if (observed.tier === lastTier) return
    lastTier = observed.tier
    listeners.forEach((listener) => listener(observed))
  }

  let observer: PerformanceObserverInstanceLike | undefined
  if (Observer !== undefined && type !== null) {
    const entryType = type
    try {
      observer = new Observer((list) => {
        for (const entry of list.getEntries()) {
          const blocking =
            entryType === 'long-animation-frame' &&
            typeof entry.blockingDuration === 'number'
              ? entry.blockingDuration
              : Math.max(0, entry.duration - LONG_TASK_BUDGET)
          entries.push({ end: entry.startTime + entry.duration, blocking })
        }
        check()
      })
      observer.observe({ type: entryType, buffered })
    } catch {
      type = null
    }
  }

  return {
    get,
    subscribe: (listener) => {
      listeners.add(listener)
      if (listeners.size === 1) {
        lastTier = get().tier
        if (type !== null) interval = setInterval(check, checkIntervalMs)
      }
      return () => {
        listeners.delete(listener)
        if (listeners.size === 0 && interval !== undefined) {
          clearInterval(interval)
          interval = undefined
        }
      }
    },
    stop: () => {
      observer?.disconnect()
      listeners.clear()
      if (interval !== undefined) clearInterval(interval)
      interval = undefined
    }
  }
}
