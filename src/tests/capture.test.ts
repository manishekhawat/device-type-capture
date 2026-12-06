import { describe, expect, test } from '@jest/globals'
import { detectRuntime, deviceTypeCapture, onNetworkChange } from '../index.js'
import type {
  DeviceTypeCaptureResult,
  NavigatorLike,
  NetworkInformationLike
} from '../index.js'
import {
  UA,
  highEndChrome,
  lowEndAndroid,
  safariIPhone,
  withGlobals
} from './fixtures.js'

const browserGlobals = (navigator: NavigatorLike): Record<string, unknown> => ({
  window: {},
  document: {},
  navigator,
  screen: { width: 1440, height: 900 }
})

describe('deviceTypeCapture with an injected navigator', () => {
  test('high-end Chromium desktop', () => {
    const result = deviceTypeCapture({
      navigator: highEndChrome,
      now: () => 1234
    })
    expect(result).toEqual({
      tier: 'high-end',
      tierLevel: 'H',
      deviceTier: 'high-end',
      networkTier: 'high-end',
      confidence: 'high',
      runtime: 'server',
      timestamp: 1234,
      tierDetails: {
        cpu: 8,
        ram: 8,
        connection: '4g',
        connectionRTT: 50,
        connectionDownlink: 10,
        saveDataMode: false
      }
    })
  })

  test('low-end Android phone', () => {
    const result = deviceTypeCapture({ navigator: lowEndAndroid })
    expect(result.tier).toBe('low-end')
    expect(result.tierLevel).toBe('L')
    expect(result.deviceTier).toBe('low-end')
    expect(result.networkTier).toBe('mid-range')
  })

  test('Safari is reported as unknown, not mid-range', () => {
    const result = deviceTypeCapture({ navigator: safariIPhone })
    expect(result.tier).toBe('unknown')
    expect(result.confidence).toBe('low')
    expect(result.tierDetails.ram).toBeNull()
    expect(result.tierDetails.connection).toBeNull()
    expect(result.tierDetails.saveDataMode).toBeNull()
  })

  test('unknownAs lets teams bucket unknown devices', () => {
    const result = deviceTypeCapture({
      navigator: safariIPhone,
      unknownAs: 'mid-range'
    })
    expect(result.tier).toBe('mid-range')
    expect(result.deviceTier).toBe('unknown')
  })

  test('ignores invalid values', () => {
    const result = deviceTypeCapture({
      navigator: {
        hardwareConcurrency: 0,
        deviceMemory: Number.NaN,
        connection: { effectiveType: '5g', rtt: -1, downlink: Infinity }
      }
    })
    expect(result.tierDetails).toEqual({
      cpu: null,
      ram: null,
      connection: null,
      connectionRTT: null,
      connectionDownlink: null,
      saveDataMode: null
    })
    expect(result.tier).toBe('unknown')
  })

  test('client info is opt-in', () => {
    expect(deviceTypeCapture({ navigator: highEndChrome }).clientInfo).toBe(
      undefined
    )
    const result = deviceTypeCapture({
      navigator: highEndChrome,
      screen: { width: 1920, height: 1080 },
      includeClientInfo: true
    })
    expect(result.clientInfo).toEqual({
      userAgent: UA.chromeWindows,
      language: 'en-GB',
      platform: 'Windows',
      mobile: false,
      browserName: 'Chrome',
      browserVersion: '124.0.0.0',
      screenWidth: 1920,
      screenHeight: 1080
    })
  })

  test('client info without a user agent or screen', () => {
    const result = deviceTypeCapture({ navigator: {}, includeClientInfo: true })
    expect(result.clientInfo).toEqual({
      userAgent: null,
      language: null,
      platform: 'Unknown',
      mobile: null,
      browserName: 'Unknown',
      browserVersion: null,
      screenWidth: null,
      screenHeight: null
    })
  })
})

describe('runtime detection', () => {
  test('a server never reads its own navigator', () => {
    withGlobals({ navigator: highEndChrome }, () => {
      expect(detectRuntime()).toBe('server')
      const result = deviceTypeCapture({ includeClientInfo: true })
      expect(result.runtime).toBe('server')
      expect(result.tier).toBe('unknown')
      expect(result.tierDetails.cpu).toBeNull()
      expect(result.clientInfo).toBe(undefined)
    })
  })

  test('a browser reads the global navigator and screen', () => {
    withGlobals(browserGlobals(highEndChrome), () => {
      expect(detectRuntime()).toBe('browser')
      const result = deviceTypeCapture({ includeClientInfo: true })
      expect(result.runtime).toBe('browser')
      expect(result.tier).toBe('high-end')
      expect(result.clientInfo?.screenWidth).toBe(1440)
    })
  })

  test('a web worker reads the global navigator but has no screen', () => {
    withGlobals(
      {
        WorkerGlobalScope: function WorkerGlobalScope () {},
        navigator: lowEndAndroid,
        screen: { width: 1, height: 1 }
      },
      () => {
        expect(detectRuntime()).toBe('worker')
        const result = deviceTypeCapture({ includeClientInfo: true })
        expect(result.runtime).toBe('worker')
        expect(result.tier).toBe('low-end')
        expect(result.clientInfo?.screenWidth).toBeNull()
      }
    )
  })
})

class FakeConnection implements NetworkInformationLike {
  effectiveType = '4g'
  rtt = 50
  private readonly listeners = new Set<() => void>()

  addEventListener (_type: 'change', listener: () => void): void {
    this.listeners.add(listener)
  }

  removeEventListener (_type: 'change', listener: () => void): void {
    this.listeners.delete(listener)
  }

  get listenerCount (): number {
    return this.listeners.size
  }

  change (effectiveType: string, rtt: number): void {
    this.effectiveType = effectiveType
    this.rtt = rtt
    this.listeners.forEach((listener) => listener())
  }
}

describe('onNetworkChange', () => {
  test('reports a fresh result on every change until unsubscribed', () => {
    const connection = new FakeConnection()
    const navigator: NavigatorLike = {
      hardwareConcurrency: 8,
      deviceMemory: 8,
      connection
    }
    const seen: DeviceTypeCaptureResult[] = []
    const stop = onNetworkChange((result) => seen.push(result), { navigator })
    expect(connection.listenerCount).toBe(1)

    connection.change('2g', 1800)
    connection.change('4g', 40)
    expect(seen.map((r) => r.networkTier)).toEqual(['low-end', 'high-end'])
    expect(seen.map((r) => r.tier)).toEqual(['low-end', 'high-end'])

    stop()
    expect(connection.listenerCount).toBe(0)
    connection.change('3g', 400)
    expect(seen).toHaveLength(2)
  })

  test('is a safe no-op without the Network Information API', () => {
    const seen: DeviceTypeCaptureResult[] = []
    const stop = onNetworkChange((result) => seen.push(result), {
      navigator: safariIPhone
    })
    stop()
    expect(seen).toHaveLength(0)
  })

  test('is a safe no-op on a server', () => {
    const stop = onNetworkChange(() => undefined)
    expect(typeof stop).toBe('function')
    stop()
  })
})
