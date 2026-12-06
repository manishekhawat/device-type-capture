import { buildClientInfo, buildResult } from './result.js'
import { toEffectiveType, toNumber, toPositiveNumber } from './signals.js'
import type {
  DeviceTypeCaptureOptions,
  DeviceTypeCaptureResult,
  HeaderGetter,
  HeadersLike,
  Signals,
  UserAgentBrand,
  UserAgentDataLike,
  UserPreferences
} from './types.js'

/**
 * Send this as the `Accept-CH` response header (over HTTPS) so Chromium
 * browsers include memory and network hints on later requests. Also send
 * `Vary` with the same list if responses differ by tier and are cached.
 */
export const ACCEPT_CH =
  'Sec-CH-Device-Memory, Device-Memory, ECT, RTT, Downlink, Sec-CH-Prefers-Reduced-Motion'

const isHeaderGetter = (headers: HeadersLike): headers is HeaderGetter =>
  typeof (headers as Partial<HeaderGetter>).get === 'function'

const readHeader = (headers: HeadersLike, name: string): string | undefined => {
  if (isHeaderGetter(headers)) return headers.get(name) ?? undefined
  const wanted = name.toLowerCase()
  const key = Object.keys(headers).find((k) => k.toLowerCase() === wanted)
  if (key === undefined) return undefined
  const value = headers[key]
  return Array.isArray(value) ? value.join(', ') : value
}

/** Parses `Sec-CH-UA`, e.g. `"Chromium";v="124", "Google Chrome";v="124"`. */
const parseBrands = (value: string): UserAgentBrand[] => {
  const brands: UserAgentBrand[] = []
  const pattern = /"([^"]*)"\s*;\s*v="([^"]*)"/g
  let match = pattern.exec(value)
  while (match !== null) {
    brands.push({ brand: match[1] ?? '', version: match[2] ?? '' })
    match = pattern.exec(value)
  }
  return brands
}

const userAgentDataFromHeaders = (
  headers: HeadersLike
): UserAgentDataLike | undefined => {
  const brands = readHeader(headers, 'Sec-CH-UA')
  const mobile = readHeader(headers, 'Sec-CH-UA-Mobile')
  const platform = readHeader(headers, 'Sec-CH-UA-Platform')
  if (brands === undefined && mobile === undefined && platform === undefined) {
    return undefined
  }
  const data: UserAgentDataLike = {}
  if (brands !== undefined) data.brands = parseBrands(brands)
  if (mobile !== undefined) data.mobile = mobile.trim() === '?1'
  if (platform !== undefined) data.platform = platform
  return data
}

/**
 * Read signals from request headers (Client Hints). CPU cores are never
 * sent as a hint, so `cores` is always null here, and most hints are only
 * sent by Chromium browsers after an `Accept-CH` opt-in.
 */
export const signalsFromHeaders = (headers: HeadersLike): Signals => {
  const saveData = readHeader(headers, 'Save-Data')
  return {
    cores: null,
    memoryGB: toPositiveNumber(
      readHeader(headers, 'Sec-CH-Device-Memory') ??
        readHeader(headers, 'Device-Memory')
    ),
    effectiveType: toEffectiveType(readHeader(headers, 'ECT')),
    rtt: toNumber(readHeader(headers, 'RTT')),
    downlink: toNumber(readHeader(headers, 'Downlink')),
    saveData:
      saveData === undefined ? null : saveData.trim().toLowerCase() === 'on'
  }
}

/** Reads `Sec-CH-Prefers-Reduced-Motion` (sent after an `Accept-CH` opt-in). */
export const preferencesFromHeaders = (headers: HeadersLike): UserPreferences => {
  const motion = readHeader(headers, 'Sec-CH-Prefers-Reduced-Motion')
    ?.trim()
    .toLowerCase()
  let reducedMotion: boolean | null = null
  if (motion === 'reduce') reducedMotion = true
  else if (motion === 'no-preference') reducedMotion = false
  return { reducedMotion, reducedData: null }
}

/** Options that only apply in a browser are not accepted for headers. */
type BrowserOnly = 'navigator' | 'screen' | 'matchMedia' | 'includeGpu'

export type HeadersOptions = Omit<DeviceTypeCaptureOptions, BrowserOnly>

/**
 * Server-side capture from an incoming request, for SSR and edge
 * middleware. Accepts Fetch `Headers` or Node's `req.headers`.
 */
export const deviceTypeCaptureFromHeaders = (
  headers: HeadersLike,
  options: HeadersOptions = {}
): DeviceTypeCaptureResult => {
  const signals = signalsFromHeaders(headers)
  const preferences = preferencesFromHeaders(headers)
  if (options.includeClientInfo !== true) {
    return buildResult(signals, 'server', options, { preferences })
  }
  const language = readHeader(headers, 'Accept-Language')
    ?.split(',')[0]
    ?.split(';')[0]
    ?.trim()
  const clientInfo = buildClientInfo({
    userAgent: readHeader(headers, 'User-Agent'),
    language: language === '' ? undefined : language,
    userAgentData: userAgentDataFromHeaders(headers)
  })
  return buildResult(signals, 'server', options, { preferences, clientInfo })
}
