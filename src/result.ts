import { classifySignals, combineTiers, toTierLevel } from './classify.js'
import { detectBrowser } from './user-agent.js'
import { getHints } from './hints.js'
import { NO_PREFERENCES } from './preferences.js'
import { toPositiveNumber } from './signals.js'
import type {
  ClientInfo,
  DeviceTypeCaptureOptions,
  DeviceTypeCaptureResult,
  GpuInfo,
  Runtime,
  ScreenLike,
  Signals,
  Tier,
  UserAgentDataLike,
  UserPreferences
} from './types.js'

export interface ClientInfoSource {
  userAgent?: string
  language?: string
  userAgentData?: UserAgentDataLike
  screen?: ScreenLike
}

export const buildClientInfo = (source: ClientInfoSource): ClientInfo => {
  const userAgent = source.userAgent ?? ''
  const browser = detectBrowser(userAgent, source.userAgentData)
  return {
    userAgent: userAgent === '' ? null : userAgent,
    language: source.language ?? null,
    platform: browser.platform,
    mobile: browser.mobile,
    browserName: browser.browserName,
    browserVersion: browser.browserVersion,
    screenWidth: toPositiveNumber(source.screen?.width),
    screenHeight: toPositiveNumber(source.screen?.height)
  }
}

/** True when two results lead to the same decisions. */
export const sameDecision = (
  a: DeviceTypeCaptureResult,
  b: DeviceTypeCaptureResult
): boolean =>
  a.tier === b.tier &&
  a.deviceTier === b.deviceTier &&
  a.networkTier === b.networkTier &&
  JSON.stringify(a.hints) === JSON.stringify(b.hints)

/**
 * Fold a measured tier into the combined tier: it lowers a tier the page
 * is not living up to, and fills in a tier the signals could not decide.
 */
const withObservedTier = (tier: Tier, observed: Tier): Tier => {
  if (observed === 'unknown') return tier
  if (tier === 'unknown') return observed
  return combineTiers(tier, observed)
}

export interface ResultExtras {
  preferences?: UserPreferences
  gpu?: GpuInfo | null
  clientInfo?: ClientInfo
}

export const buildResult = (
  signals: Signals,
  runtime: Runtime,
  options: DeviceTypeCaptureOptions,
  extras: ResultExtras = {}
): DeviceTypeCaptureResult => {
  const now = options.now ?? Date.now
  const classification = classifySignals(signals, {
    thresholds: options.thresholds
  })
  if (options.observed !== undefined) {
    classification.tier = withObservedTier(
      classification.tier,
      options.observed.tier
    )
  }
  if (classification.tier === 'unknown' && options.unknownAs !== undefined) {
    classification.tier = options.unknownAs
  }
  classification.tierLevel = toTierLevel(classification.tier)
  const preferences = extras.preferences ?? { ...NO_PREFERENCES }
  const gpu = extras.gpu ?? undefined
  const result: DeviceTypeCaptureResult = {
    ...classification,
    runtime,
    timestamp: now(),
    preferences,
    hints: getHints({
      tier: classification.tier,
      networkTier: classification.networkTier,
      saveData: signals.saveData,
      preferences,
      gpuTier: gpu?.tier
    }),
    tierDetails: {
      cpu: signals.cores,
      ram: signals.memoryGB,
      connection: signals.effectiveType,
      connectionRTT: signals.rtt,
      connectionDownlink: signals.downlink,
      saveDataMode: signals.saveData
    }
  }
  if (gpu !== undefined) result.gpu = gpu
  if (options.observed !== undefined) result.observed = options.observed
  if (extras.clientInfo !== undefined) result.clientInfo = extras.clientInfo
  return result
}
