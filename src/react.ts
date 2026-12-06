import { useMemo, useSyncExternalStore } from 'react'
import { createDeviceTierStore } from './store.js'
import type { DeviceTierStoreOptions } from './store.js'
import type { DeviceTypeCaptureResult } from './types.js'

export { createDeviceTierStore } from './store.js'
export type { DeviceTierStore } from './store.js'

export type UseDeviceTierOptions = DeviceTierStoreOptions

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
