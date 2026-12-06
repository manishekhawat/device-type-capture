import { detectGpu } from './gpu.js'
import {
  DEFAULT_VIDEO_QUERY,
  queryVideoCapabilities,
  withVideoCapabilities
} from './video.js'
import { NO_PREFERENCES, preferencesFromMatchMedia } from './preferences.js'
import { buildClientInfo, buildResult, sameDecision } from './result.js'
import { EMPTY_SIGNALS, signalsFromNavigator } from './signals.js'
import type {
  DeviceTypeCaptureOptions,
  DeviceTypeCaptureResult,
  MatchMedia,
  NavigatorLike,
  Runtime,
  ScreenLike,
  UserPreferences,
  VideoQuery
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
  let gpu = options.gpu ?? null
  if (gpu === null && options.includeGpu === true && runtime !== 'server') {
    gpu = detectGpu()
  }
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

export interface AsyncCaptureOptions extends DeviceTypeCaptureOptions {
  /**
   * The video to check with Media Capabilities. Defaults to 1080p30 H.264
   * at 5 Mbit/s; pass `false` to skip the check.
   */
  video?: VideoQuery | false
}

/**
 * Like `deviceTypeCapture`, plus asynchronous signals: currently Media
 * Capabilities, which adds `video` and turns autoplay off for video that
 * would not decode smoothly. Never rejects.
 */
export const deviceTypeCaptureAsync = async (
  options: AsyncCaptureOptions = {}
): Promise<DeviceTypeCaptureResult> => {
  const result = deviceTypeCapture(options)
  if (options.video === false) return result
  const nav = resolveNavigator(options, detectRuntime())
  const video = await queryVideoCapabilities(
    nav?.mediaCapabilities,
    options.video ?? DEFAULT_VIDEO_QUERY
  )
  return withVideoCapabilities(result, video)
}

export interface NetworkChangeOptions extends DeviceTypeCaptureOptions {
  /**
   * Wait until the network has stopped changing for this many milliseconds
   * before reporting, so a connection that flips between 3g and 4g does not
   * cause a burst of updates. Default 0 (report every change at once).
   */
  delayMs?: number
  /**
   * Only report when a decision changes: `tier`, `deviceTier`,
   * `networkTier` or `hints`. Changes in raw values such as RTT alone are
   * then ignored. Default `false`.
   */
  onlyWhenTierChanges?: boolean
}

/**
 * Call `listener` with a fresh result whenever the browser reports a
 * network change. Returns a function that stops listening. Where the
 * Network Information API is missing (Safari, Firefox, servers) the
 * listener is never called.
 */
export const onNetworkChange = (
  listener: (result: DeviceTypeCaptureResult) => void,
  options: NetworkChangeOptions = {}
): (() => void) => {
  const { delayMs = 0, onlyWhenTierChanges = false, ...captureOptions } =
    options
  const connection = resolveNavigator(
    captureOptions,
    detectRuntime()
  )?.connection
  if (
    connection === undefined ||
    typeof connection.addEventListener !== 'function'
  ) {
    return () => undefined
  }
  let last = onlyWhenTierChanges ? deviceTypeCapture(captureOptions) : undefined
  let timer: ReturnType<typeof setTimeout> | undefined

  const report = (): void => {
    timer = undefined
    const result = deviceTypeCapture(captureOptions)
    if (last !== undefined && sameDecision(last, result)) return
    if (onlyWhenTierChanges) last = result
    listener(result)
  }
  const handler = (): void => {
    if (delayMs <= 0) {
      report()
      return
    }
    if (timer !== undefined) clearTimeout(timer)
    timer = setTimeout(report, delayMs)
  }
  connection.addEventListener('change', handler)
  return () => {
    if (timer !== undefined) clearTimeout(timer)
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
export { getHints, hintsFor } from './hints.js'
export {
  DEFAULT_VIDEO_QUERY,
  queryVideoCapabilities,
  withVideoCapabilities
} from './video.js'
export {
  applyGrowthBookAttributes,
  toFlagAttributes,
  withLaunchDarklyAttributes,
  withStatsigAttributes
} from './flags.js'
export type {
  FlagAttributeOptions,
  FlagAttributes,
  GrowthBookLike,
  LaunchDarklyContextLike,
  LaunchDarklyOptions,
  StatsigUserLike
} from './flags.js'
export { gpuFromDetectGpu } from './detect-gpu.js'
export type { DetectGpuResultLike } from './detect-gpu.js'
export { createDeviceTierStore } from './store.js'
export {
  createPerformanceMonitor,
  DEFAULT_OBSERVED_THRESHOLDS
} from './observed.js'
export type {
  ObservedPerformance,
  ObservedThresholds,
  PerformanceMonitor,
  PerformanceMonitorOptions,
  PerformanceObserverLike
} from './observed.js'
export {
  applyToDocument,
  bindToDocument,
  documentAttributes,
  getInlineScript
} from './document.js'
export type {
  AttributeTarget,
  DocumentAttributeOptions,
  InlineScriptOptions
} from './document.js'
export type { DeviceTierStore, DeviceTierStoreOptions } from './store.js'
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
  AnimationLevel,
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
  HeadersLike,
  Hints,
  ImageQuality,
  MatchMedia,
  MediaCapabilitiesInfoLike,
  MediaCapabilitiesLike,
  MediaDecodingConfigurationLike,
  NavigatorLike,
  NetworkInformationLike,
  NetworkThresholds,
  Platform,
  Runtime,
  ScreenLike,
  Signals,
  ThresholdOverrides,
  Thresholds,
  Tier,
  TierDetails,
  TierLevel,
  UserAgentBrand,
  UserAgentDataLike,
  UserPreferences,
  VideoCapabilities,
  VideoQuery
} from './types.js'
