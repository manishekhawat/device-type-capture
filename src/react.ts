import { useMemo, useSyncExternalStore } from 'react'
import { deviceTypeCaptureFromHeaders } from './headers.js'
import { deviceTypeCapture, onNetworkChange } from './index.js'
import type { DeviceTypeCaptureOptions, DeviceTypeCaptureResult } from './types.js'

export interface UseDeviceTierOptions extends DeviceTypeCaptureOptions {
  /**
   * What the server rendered with, for example the result of
   * `deviceTypeCaptureFromHeaders(request.headers)` passed down as a prop.
   * Used for the server render and for hydration, so they match. Without
   * it, both use an all-`unknown` result.
   */
  serverResult?: DeviceTypeCaptureResult
}

export interface DeviceTierStore {
  subscribe: (onStoreChange: () => void) => () => void
  getSnapshot: () => DeviceTypeCaptureResult
  getServerSnapshot: () => DeviceTypeCaptureResult
}

/**
 * An external store for `useSyncExternalStore`, usable with any framework
 * that supports the same contract. Snapshots are cached so React only
 * re-renders when the network actually changes.
 */
export const createDeviceTierStore = (
  options: UseDeviceTierOptions = {}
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

/**
 * React 18+ hook: the current device tier, updated when the network
 * changes. Safe for server rendering and hydration. Options are read on
 * the first render only.
 *
 * @example
 * const { tier, hints } = useDeviceTier({ unknownAs: 'mid-range' })
 */
export const useDeviceTier = (
  options: UseDeviceTierOptions = {}
): DeviceTypeCaptureResult => {
  // Options are deliberately read once, like useState's initial value.
  const store = useMemo(() => createDeviceTierStore(options), [])
  return useSyncExternalStore(
    store.subscribe,
    store.getSnapshot,
    store.getServerSnapshot
  )
}
