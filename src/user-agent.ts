import type {
  BrowserName,
  Platform,
  UserAgentBrand,
  UserAgentDataLike
} from './types.js'

export interface BrowserInfo {
  browserName: BrowserName
  browserVersion: string | null
  platform: Platform
  mobile: boolean | null
}

/**
 * Order matters: Edge, Opera, Samsung Internet and Chrome on iOS all carry
 * a "Chrome" or "Safari" token too, so the more specific tokens go first.
 */
const BROWSER_PATTERNS: Array<[BrowserName, RegExp]> = [
  ['Edge', /\bEdg(?:e|A|iOS)?\/([\d.]+)/],
  ['Opera', /\b(?:OPR|OPT|OPiOS)\/([\d.]+)/],
  ['Samsung Internet', /\bSamsungBrowser\/([\d.]+)/],
  ['Chrome', /\bCriOS\/([\d.]+)/],
  ['Firefox', /\b(?:Firefox|FxiOS)\/([\d.]+)/],
  ['Chromium', /\bChromium\/([\d.]+)/],
  ['Chrome', /\bChrome\/([\d.]+)/],
  ['IE', /\bMSIE ([\d.]+)/],
  ['IE', /\bTrident\/.*\brv:([\d.]+)/],
  // Safari's version is in "Version/x"; the "Safari/x" token is the WebKit build.
  ['Safari', /\bVersion\/([\d.]+).*\bSafari\//]
]

const PLATFORM_PATTERNS: Array<[Platform, RegExp]> = [
  ['Windows', /Windows/],
  ['iOS', /iPhone|iPad|iPod/],
  ['Android', /Android/],
  ['ChromeOS', /CrOS/],
  ['macOS', /Macintosh|Mac OS X/],
  ['Linux', /Linux/]
]

/** Brand names reported by User-Agent Client Hints, most specific first. */
const BRANDS: Array<[BrowserName, string]> = [
  ['Edge', 'Microsoft Edge'],
  ['Opera', 'Opera'],
  ['Samsung Internet', 'Samsung Internet'],
  ['Brave', 'Brave'],
  ['Chrome', 'Google Chrome'],
  ['Chromium', 'Chromium']
]

const PLATFORM_HINTS: Record<string, Platform> = {
  windows: 'Windows',
  macos: 'macOS',
  ios: 'iOS',
  android: 'Android',
  'chrome os': 'ChromeOS',
  chromeos: 'ChromeOS',
  linux: 'Linux'
}

export const parseUserAgent = (userAgent: string): BrowserInfo => {
  let browserName: BrowserName = 'Unknown'
  let browserVersion: string | null = null
  for (const [name, pattern] of BROWSER_PATTERNS) {
    const match = pattern.exec(userAgent)
    if (match !== null) {
      browserName = name
      browserVersion = match[1] ?? null
      break
    }
  }
  const platform =
    PLATFORM_PATTERNS.find(([, pattern]) => pattern.test(userAgent))?.[0] ??
    'Unknown'
  const mobile =
    userAgent === '' ? null : /Mobi|iPhone|iPod/.test(userAgent)
  return { browserName, browserVersion, platform, mobile }
}

export const browserFromBrands = (
  brands: UserAgentBrand[]
): Pick<BrowserInfo, 'browserName' | 'browserVersion'> | null => {
  for (const [name, brand] of BRANDS) {
    const found = brands.find((b) => b.brand === brand)
    if (found !== undefined) {
      return { browserName: name, browserVersion: found.version }
    }
  }
  return null
}

export const platformFromHint = (hint: string | undefined): Platform | null => {
  if (hint === undefined) return null
  return PLATFORM_HINTS[hint.trim().replace(/"/g, '').toLowerCase()] ?? null
}

/**
 * Prefer User-Agent Client Hints where available (Chromium), because the
 * user agent string is frozen there, and fall back to parsing the string.
 */
export const detectBrowser = (
  userAgent: string,
  uaData?: UserAgentDataLike
): BrowserInfo => {
  const fromString = parseUserAgent(userAgent)
  if (uaData === undefined) return fromString

  const fromBrands =
    uaData.brands !== undefined ? browserFromBrands(uaData.brands) : null
  let { browserName, browserVersion } = fromString
  if (fromBrands !== null) {
    // Keep the fuller version from the string when both agree on the browser.
    const sameBrowser = fromBrands.browserName === fromString.browserName
    browserName = fromBrands.browserName
    browserVersion = sameBrowser
      ? fromString.browserVersion ?? fromBrands.browserVersion
      : fromBrands.browserVersion
  }
  return {
    browserName,
    browserVersion,
    platform: platformFromHint(uaData.platform) ?? fromString.platform,
    mobile: uaData.mobile ?? fromString.mobile
  }
}
