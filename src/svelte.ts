import { detectRuntime } from './index.js'
import { createDeviceTierStore } from './store.js'
import type { DeviceTierStoreOptions } from './store.js'
import type { DeviceTypeCaptureResult } from './types.js'

/** Svelte's readable store contract (works with `$store` in Svelte 3 to 5). */
export interface Readable<T> {
  subscribe: (run: (value: T) => void) => () => void
}

/**
 * A Svelte readable store holding the current result, updated when the
 * network changes. The network listener only runs while the store has
 * subscribers. No dependency on Svelte itself.
 *
 * @example
 * const device = deviceTierStore({ unknownAs: 'mid-range' })
 * // in a component: {$device.tier}
 */
export const deviceTierStore = (
  options: DeviceTierStoreOptions = {}
): Readable<DeviceTypeCaptureResult> => {
  const store = createDeviceTierStore(options)
  return {
    subscribe: (run) => {
      if (detectRuntime() === 'server') {
        run(store.getServerSnapshot())
        return () => undefined
      }
      run(store.getSnapshot())
      return store.subscribe(() => run(store.getSnapshot()))
    }
  }
}
