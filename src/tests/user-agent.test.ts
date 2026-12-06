import { describe, expect, test } from '@jest/globals'
import { detectBrowser, parseUserAgent } from '../index.js'
import type { BrowserName, Platform } from '../index.js'
import { UA } from './fixtures.js'

describe('parseUserAgent', () => {
  const cases: Array<
    [keyof typeof UA, BrowserName, string | null, Platform, boolean]
  > = [
    ['chromeWindows', 'Chrome', '124.0.0.0', 'Windows', false],
    ['chromeAndroid', 'Chrome', '124.0.0.0', 'Android', true],
    ['chromeAndroidTablet', 'Chrome', '124.0.0.0', 'Android', false],
    ['chromeOS', 'Chrome', '124.0.0.0', 'ChromeOS', false],
    ['chromeIOS', 'Chrome', '124.0.6367.88', 'iOS', true],
    ['edgeWindows', 'Edge', '124.0.2478.80', 'Windows', false],
    ['edgeLegacy', 'Edge', '18.19582', 'Windows', false],
    ['operaWindows', 'Opera', '110.0.0.0', 'Windows', false],
    ['samsungAndroid', 'Samsung Internet', '24.0', 'Android', true],
    ['firefoxWindows', 'Firefox', '125.0', 'Windows', false],
    ['firefoxLinux', 'Firefox', '125.0', 'Linux', false],
    ['firefoxIOS', 'Firefox', '125.0', 'iOS', true],
    ['safariMac', 'Safari', '17.4.1', 'macOS', false],
    ['safariIPhone', 'Safari', '17.4', 'iOS', true],
    ['ie11', 'IE', '11.0', 'Windows', false],
    ['ie10', 'IE', '10.0', 'Windows', false]
  ]
  for (const [key, browserName, browserVersion, platform, mobile] of cases) {
    test(key, () => {
      expect(parseUserAgent(UA[key])).toEqual({
        browserName,
        browserVersion,
        platform,
        mobile
      })
    })
  }

  test('an unrecognised or empty user agent', () => {
    expect(parseUserAgent('curl/8.0')).toEqual({
      browserName: 'Unknown',
      browserVersion: null,
      platform: 'Unknown',
      mobile: false
    })
    expect(parseUserAgent('').mobile).toBeNull()
  })
})

describe('detectBrowser with User-Agent Client Hints', () => {
  test('brand wins over the frozen user agent string', () => {
    const result = detectBrowser(UA.chromeWindows, {
      brands: [
        { brand: 'Not-A.Brand', version: '99' },
        { brand: 'Chromium', version: '124' },
        { brand: 'Brave', version: '124' }
      ],
      mobile: false,
      platform: 'Windows'
    })
    expect(result.browserName).toBe('Brave')
    expect(result.browserVersion).toBe('124')
  })

  test('keeps the fuller version when brand and string agree', () => {
    const result = detectBrowser(UA.edgeWindows, {
      brands: [
        { brand: 'Chromium', version: '124' },
        { brand: 'Microsoft Edge', version: '124' }
      ]
    })
    expect(result.browserName).toBe('Edge')
    expect(result.browserVersion).toBe('124.0.2478.80')
  })

  test('platform and mobile hints override the string', () => {
    const result = detectBrowser(UA.chromeWindows, {
      brands: [{ brand: 'Google Chrome', version: '124' }],
      mobile: true,
      platform: '"Android"'
    })
    expect(result.platform).toBe('Android')
    expect(result.mobile).toBe(true)
  })

  test('falls back to the string when hints are incomplete', () => {
    const result = detectBrowser(UA.safariMac, { platform: 'Unheard-of OS' })
    expect(result).toEqual(parseUserAgent(UA.safariMac))
  })

  test('only GREASE brands', () => {
    const result = detectBrowser(UA.chromeWindows, {
      brands: [{ brand: 'Not A(Brand', version: '8' }]
    })
    expect(result.browserName).toBe('Chrome')
  })
})
