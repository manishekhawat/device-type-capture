import { detectGpu } from './gpu.js'
import { NO_PREFERENCES, preferencesFromMatchMedia } from './preferences.js'
import { buildClientInfo, buildResult } from './result.js'
import { EMPTY_SIGNALS, signalsFromNavigator } from './signals.js'
import type {
  DeviceTypeCaptureOptions,
  DeviceTypeCaptureResult,
  MatchMedia,
  NavigatorLike,
  Runtime,
  ScreenLike,
  UserPreferences
} from './types.js'

interface GlobalLike {
  window?: unknown
  document?: unknown
  navigator?: NavigatorLike
  screen?: ScreenLike
  matchMedia?: MatchMedia
  WorkerGlobalScope?: unknown
}

const globals = (): GlobalLike => globalThis as unknown as GlobalLike

/**
 * Node 21+, Deno, Bun and edge runtimes all have a global `navigator`, but
 * it describes the server. Only a page or a web worker describes the user.
 */
export const detectRuntime = (): Runtime => {
  const g = globals()
  if (g.window !== undefined && g.document !== undefined) return 'browser'
  if (g.WorkerGlobalScope !== undefined) return 'worker'
  return 'server'
}

const resolvePreferences = (
  options: DeviceTypeCaptureOptions,
  runtime: Runtime
): UserPreferences => {
  if (options.matchMedia !== undefined) {
    return preferencesFromMatchMedia(options.matchMedia)
  }
  const g = globals()
  if (runtime !== 'browser' || typeof g.matchMedia !== 'function') {
    return { ...NO_PREFERENCES }
  }
  return preferencesFromMatchMedia((query) => g.matchMedia?.(query) ?? { matches: false })
}

const resolveNavigator = (
  options: DeviceTypeCaptureOptions,
  runtime: Runtime
): NavigatorLike | undefined => {
  if (options.navigator !== undefined) return options.navigator
  return runtime === 'server' ? undefined : globals().navigator
}

/**
 * Classify the current device and network. Safe to call anywhere: on the
 * server it returns `unknown` tiers instead of throwing.
 *
 * @example
 * const { tier, deviceTier, networkTier } = deviceTypeCapture()
 * if (tier === 'low-end') loadLiteExperience()
 */
export const deviceTypeCapture = (
  options: DeviceTypeCaptureOptions = {}
): DeviceTypeCaptureResult => {
  const runtime = detectRuntime()
  const nav = resolveNavigator(options, runtime)
  const signals = nav !== undefined ? signalsFromNavigator(nav) : EMPTY_SIGNALS
  const preferences = resolvePreferences(options, runtime)
  const gpu =
    options.includeGpu === true && runtime !== 'server' ? detectGpu() : null
  if (options.includeClientInfo !== true || nav === undefined) {
    return buildResult(signals, runtime, options, { preferences, gpu })
  }
  const screen =
    options.screen ?? (runtime === 'browser' ? globals().screen : undefined)
  const clientInfo = buildClientInfo({
    userAgent: nav.userAgent,
    language: nav.language,
    userAgentData: nav.userAgentData,
    screen
  })
  return buildResult(signals, runtime, options, {
    preferences,
    gpu,
    clientInfo
  })
}

/**
 * Call `listener` with a fresh result whenever the browser reports a
 * network change. Returns a function that stops listening. Where the
 * Network Information API is missing (Safari, Firefox, servers) the
 * listener is never called.
 */
export const onNetworkChange = (
  listener: (result: DeviceTypeCaptureResult) => void,
  options: DeviceTypeCaptureOptions = {}
): (() => void) => {
  const connection = resolveNavigator(options, detectRuntime())?.connection
  if (
    connection === undefined ||
    typeof connection.addEventListener !== 'function'
  ) {
    return () => undefined
  }
  const handler = (): void => {
    listener(deviceTypeCapture(options))
  }
  connection.addEventListener('change', handler)
  return () => {
    connection.removeEventListener?.('change', handler)
  }
}

export {
  ACCEPT_CH,
  deviceTypeCaptureFromHeaders,
  preferencesFromHeaders,
  signalsFromHeaders
} from './headers.js'
export type { HeadersOptions } from './headers.js'
export { classifyGpu, detectGpu } from './gpu.js'
export { getHints } from './hints.js'
export type { HintsInput } from './hints.js'
export { preferencesFromMatchMedia } from './preferences.js'
export {
  DEFAULT_THRESHOLDS,
  classifyDevice,
  classifyNetwork,
  classifySignals,
  combineTiers
} from './classify.js'
export { detectBrowser, parseUserAgent } from './user-agent.js'
export type { BrowserInfo } from './user-agent.js'
export { signalsFromNavigator } from './signals.js'
export type {
  BrowserName,
  Classification,
  ClientInfo,
  Confidence,
  DeviceThresholds,
  DeviceTypeCaptureOptions,
  DeviceTypeCaptureResult,
  EffectiveType,
  GpuInfo,
  HeaderGetter,
  Hints,
  ImageQuality,
  AnimationLevel,
  MatchMedia,
  HeadersLike,
  NavigatorLike,
  NetworkInformationLike,
  NetworkThresholds,
  Platform,
  Runtime,
  ScreenLike,
  Signals,
  Thresholds,
  ThresholdOverrides,
  Tier,
  TierDetails,
  TierLevel,
  UserAgentBrand,
  UserAgentDataLike,
  UserPreferences
} from './types.js'
