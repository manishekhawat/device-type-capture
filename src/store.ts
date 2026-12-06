import { deviceTypeCaptureFromHeaders } from './headers.js'
import { deviceTypeCapture, onNetworkChange } from './index.js'
import type { PerformanceMonitor } from './observed.js'
import { sameDecision } from './result.js'
import type { DeviceTypeCaptureOptions, DeviceTypeCaptureResult } from './types.js'

export interface DeviceTierStoreOptions extends DeviceTypeCaptureOptions {
  /**
   * What the server rendered with, for example the result of
   * `deviceTypeCaptureFromHeaders(request.headers)` passed down to the
   * page. Used for the server render and for hydration, so they match.
   * Without it, both use an all-`unknown` result.
   */
  serverResult?: DeviceTypeCaptureResult
  /**
   * Wait until the network has been stable for this many milliseconds
   * before updating (see `onNetworkChange`'s `delayMs`). Default 0.
   */
  networkChangeDelayMs?: number
  /**
   * A monitor from `createPerformanceMonitor()`: how the page actually
   * performs (long frames) then lowers the tier, or decides it where the
   * signals cannot. Chromium only; elsewhere it reports `unknown` and has
   * no effect. Passed in, rather than created here, so apps that do not
   * use it do not ship it.
   */
  performanceMonitor?: PerformanceMonitor
}

/** The `useSyncExternalStore` contract, which the framework bindings build on. */
export interface DeviceTierStore {
  subscribe: (onStoreChange: () => void) => () => void
  getSnapshot: () => DeviceTypeCaptureResult
  getServerSnapshot: () => DeviceTypeCaptureResult
}

/**
 * An external store for the current result. Snapshots are cached, and
 * subscribers are only notified when a decision changes (tier or hints),
 * not on every small RTT or downlink fluctuation.
 */
export const createDeviceTierStore = (
  options: DeviceTierStoreOptions = {}
): DeviceTierStore => {
  const {
    serverResult,
    networkChangeDelayMs = 0,
    performanceMonitor: monitor,
    ...captureOptions
  } = options
  const capture = (): DeviceTypeCaptureResult =>
    deviceTypeCapture(
      monitor === undefined
        ? captureOptions
        : { ...captureOptions, observed: monitor.get() }
    )

  let current: DeviceTypeCaptureResult | undefined
  let server: DeviceTypeCaptureResult | undefined
  const getSnapshot = (): DeviceTypeCaptureResult => {
    if (current === undefined) current = capture()
    return current
  }

  return {
    subscribe: (onStoreChange) => {
      const refresh = (): void => {
        const next = capture()
        if (current !== undefined && sameDecision(current, next)) return
        current = next
        onStoreChange()
      }
      const stopNetwork = onNetworkChange(refresh, {
        ...captureOptions,
        delayMs: networkChangeDelayMs
      })
      const stopObserved = monitor?.subscribe(refresh)
      return () => {
        stopNetwork()
        stopObserved?.()
      }
    },
    getSnapshot,
    getServerSnapshot: () => {
      if (server === undefined) {
        server =
          serverResult ??
          deviceTypeCaptureFromHeaders(
            {},
            {
              thresholds: captureOptions.thresholds,
              unknownAs: captureOptions.unknownAs,
              now: captureOptions.now
            }
          )
      }
      return server
    }
  }
}
