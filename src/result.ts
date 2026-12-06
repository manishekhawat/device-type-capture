import { classifySignals } from './classify.js'
import { detectBrowser } from './user-agent.js'
import type {
  ClientInfo,
  DeviceTypeCaptureOptions,
  DeviceTypeCaptureResult,
  Runtime,
  ScreenLike,
  Signals,
  UserAgentDataLike
} from './types.js'
import { toPositiveNumber } from './signals.js'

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

export const buildResult = (
  signals: Signals,
  runtime: Runtime,
  options: DeviceTypeCaptureOptions,
  clientInfo?: ClientInfo
): DeviceTypeCaptureResult => {
  const now = options.now ?? Date.now
  const result: DeviceTypeCaptureResult = {
    ...classifySignals(signals, options),
    runtime,
    timestamp: now(),
    tierDetails: {
      cpu: signals.cores,
      ram: signals.memoryGB,
      connection: signals.effectiveType,
      connectionRTT: signals.rtt,
      connectionDownlink: signals.downlink,
      saveDataMode: signals.saveData
    }
  }
  if (clientInfo !== undefined) result.clientInfo = clientInfo
  return result
}
