import { deviceTypeCaptureFromHeaders } from './headers.js'
import { deviceTypeCapture, onNetworkChange } from './index.js'
import type { DeviceTypeCaptureOptions, DeviceTypeCaptureResult } from './types.js'

export interface DeviceTierStoreOptions extends DeviceTypeCaptureOptions {
  /**
   * What the server rendered with, for example the result of
   * `deviceTypeCaptureFromHeaders(request.headers)` passed down to the
   * page. Used for the server render and for hydration, so they match.
   * Without it, both use an all-`unknown` result.
   */
  serverResult?: DeviceTypeCaptureResult
}

/** The `useSyncExternalStore` contract, which the framework bindings build on. */
export interface DeviceTierStore {
  subscribe: (onStoreChange: () => void) => () => void
  getSnapshot: () => DeviceTypeCaptureResult
  getServerSnapshot: () => DeviceTypeCaptureResult
}

/**
 * An external store for the current result. Snapshots are cached, so
 * frameworks only re-render when the network actually changes.
 */
export const createDeviceTierStore = (
  options: DeviceTierStoreOptions = {}
): DeviceTierStore => {
  const { serverResult, ...captureOptions } = options
  let current: DeviceTypeCaptureResult | undefined
  let server: DeviceTypeCaptureResult | undefined
  return {
    subscribe: (onStoreChange) =>
      onNetworkChange((result) => {
        current = result
        onStoreChange()
      }, captureOptions),
    getSnapshot: () => {
      if (current === undefined) current = deviceTypeCapture(captureOptions)
      return current
    },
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
