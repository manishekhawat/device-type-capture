import { describe, expect, test } from '@jest/globals'
import {
  ACCEPT_CH,
  deviceTypeCaptureFromHeaders,
  signalsFromHeaders
} from '../index.js'
import { UA } from './fixtures.js'

describe('signalsFromHeaders', () => {
  test('reads Client Hints from a plain object, case-insensitively', () => {
    expect(
      signalsFromHeaders({
        'Device-Memory': '4',
        ect: '3g',
        RTT: '350',
        downlink: '1.45',
        'save-data': 'on'
      })
    ).toEqual({
      cores: null,
      memoryGB: 4,
      effectiveType: '3g',
      rtt: 350,
      downlink: 1.45,
      saveData: true
    })
  })

  test('prefers Sec-CH-Device-Memory and accepts array values', () => {
    const signals = signalsFromHeaders({
      'sec-ch-device-memory': ['8'],
      'device-memory': '2'
    })
    expect(signals.memoryGB).toBe(8)
  })

  test('reads from a Fetch Headers-like object', () => {
    const values: Record<string, string> = {
      'device-memory': '0.5',
      ect: '2g',
      'save-data': 'off'
    }
    const headers = {
      get: (name: string): string | null => values[name.toLowerCase()] ?? null
    }
    const signals = signalsFromHeaders(headers)
    expect(signals.memoryGB).toBe(0.5)
    expect(signals.effectiveType).toBe('2g')
    expect(signals.saveData).toBe(false)
  })

  test('no hints at all', () => {
    expect(signalsFromHeaders({ 'user-agent': UA.safariMac })).toEqual({
      cores: null,
      memoryGB: null,
      effectiveType: null,
      rtt: null,
      downlink: null,
      saveData: null
    })
  })
})

describe('deviceTypeCaptureFromHeaders', () => {
  test('classifies a request from Chromium hints', () => {
    const result = deviceTypeCaptureFromHeaders(
      { 'device-memory': '8', ect: '4g', rtt: '50' },
      { now: () => 42 }
    )
    expect(result).toEqual({
      tier: 'high-end',
      tierLevel: 'H',
      deviceTier: 'high-end',
      networkTier: 'high-end',
      confidence: 'medium',
      runtime: 'server',
      timestamp: 42,
      preferences: { reducedMotion: null, reducedData: null },
      hints: {
        imageQuality: 'high',
        maxImageDensity: 3,
        animations: 'full',
        autoplayVideo: true,
        prefetch: true
      },
      tierDetails: {
        cpu: null,
        ram: 8,
        connection: '4g',
        connectionRTT: 50,
        connectionDownlink: null,
        saveDataMode: null
      }
    })
  })

  test('Save-Data on its own is enough to serve the lite experience', () => {
    const result = deviceTypeCaptureFromHeaders({ 'save-data': 'on' })
    expect(result.tier).toBe('low-end')
  })

  test('client info from User-Agent and UA Client Hints', () => {
    const result = deviceTypeCaptureFromHeaders(
      {
        'user-agent': UA.chromeAndroid,
        'sec-ch-ua':
          '"Chromium";v="124", "Microsoft Edge";v="124", "Not-A.Brand";v="99"',
        'sec-ch-ua-mobile': '?1',
        'sec-ch-ua-platform': '"Android"',
        'accept-language': 'hi-IN,hi;q=0.9,en;q=0.8'
      },
      { includeClientInfo: true }
    )
    expect(result.clientInfo).toEqual({
      userAgent: UA.chromeAndroid,
      language: 'hi-IN',
      platform: 'Android',
      mobile: true,
      browserName: 'Edge',
      browserVersion: '124',
      screenWidth: null,
      screenHeight: null
    })
  })

  test('client info with no identifying headers', () => {
    const result = deviceTypeCaptureFromHeaders(
      { 'accept-language': '' },
      { includeClientInfo: true }
    )
    expect(result.clientInfo?.language).toBeNull()
    expect(result.clientInfo?.browserName).toBe('Unknown')
  })

  test('reads the reduced-motion hint', () => {
    const reduce = deviceTypeCaptureFromHeaders({
      'sec-ch-prefers-reduced-motion': 'reduce'
    })
    expect(reduce.preferences.reducedMotion).toBe(true)
    expect(reduce.hints.animations).toBe('none')
    const noPreference = deviceTypeCaptureFromHeaders({
      'Sec-CH-Prefers-Reduced-Motion': 'no-preference'
    })
    expect(noPreference.preferences.reducedMotion).toBe(false)
  })

  test('ACCEPT_CH lists the hints this library reads', () => {
    for (const hint of [
      'Device-Memory',
      'ECT',
      'RTT',
      'Downlink',
      'Sec-CH-Prefers-Reduced-Motion'
    ]) {
      expect(ACCEPT_CH.split(', ')).toContain(hint)
    }
  })
})
