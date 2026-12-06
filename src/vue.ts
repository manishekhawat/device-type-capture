import {
  getCurrentInstance,
  getCurrentScope,
  onMounted,
  onScopeDispose,
  shallowRef
} from 'vue'
import type { ShallowRef } from 'vue'
import { detectRuntime } from './index.js'
import { createDeviceTierStore } from './store.js'
import type { DeviceTierStoreOptions } from './store.js'
import type { DeviceTypeCaptureResult } from './types.js'

export interface UseDeviceTierVueOptions extends DeviceTierStoreOptions {
  /**
   * Set when the component is server-rendered and hydrated (Nuxt, Vue SSR):
   * the first client render then matches the server, and the real result
   * is applied once the component is mounted.
   */
  ssr?: boolean
}

/**
 * Vue 3 composable: a shallow ref holding the current result, updated when
 * the network changes and cleaned up with the component or effect scope.
 *
 * @example
 * const device = useDeviceTier({ unknownAs: 'mid-range' })
 * const quality = computed(() => device.value.hints.imageQuality)
 */
export const useDeviceTier = (
  options: UseDeviceTierVueOptions = {}
): ShallowRef<DeviceTypeCaptureResult> => {
  const { ssr, ...storeOptions } = options
  const store = createDeviceTierStore(storeOptions)
  const onServer = detectRuntime() === 'server'
  const hydrating = ssr === true && getCurrentInstance() !== null
  const state = shallowRef(
    onServer || hydrating ? store.getServerSnapshot() : store.getSnapshot()
  )
  if (onServer) return state

  if (hydrating) {
    onMounted(() => {
      state.value = store.getSnapshot()
    })
  }
  const stop = store.subscribe(() => {
    state.value = store.getSnapshot()
  })
  if (getCurrentScope() !== undefined) onScopeDispose(stop)
  return state
}
