import type { NavigatorLike, NetworkInformationLike } from '../index.js'

export const UA = {
  chromeWindows:
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
  chromeAndroid:
    'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36',
  chromeAndroidTablet:
    'Mozilla/5.0 (Linux; Android 13; SM-X700) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
  chromeOS:
    'Mozilla/5.0 (X11; CrOS x86_64 14541.0.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
  chromeIOS:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/124.0.6367.88 Mobile/15E148 Safari/604.1',
  edgeWindows:
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36 Edg/124.0.2478.80',
  edgeLegacy:
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/70.0.3538.102 Safari/537.36 Edge/18.19582',
  operaWindows:
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36 OPR/110.0.0.0',
  samsungAndroid:
    'Mozilla/5.0 (Linux; Android 14; SM-S921B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/24.0 Chrome/117.0.0.0 Mobile Safari/537.36',
  firefoxWindows:
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:125.0) Gecko/20100101 Firefox/125.0',
  firefoxLinux:
    'Mozilla/5.0 (X11; Linux x86_64; rv:125.0) Gecko/20100101 Firefox/125.0',
  firefoxIOS:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) FxiOS/125.0 Mobile/15E148 Safari/605.1.15',
  safariMac:
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4.1 Safari/605.1.15',
  safariIPhone:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1',
  ie11: 'Mozilla/5.0 (Windows NT 10.0; WOW64; Trident/7.0; rv:11.0) like Gecko',
  ie10: 'Mozilla/5.0 (compatible; MSIE 10.0; Windows NT 6.2; Trident/6.0)'
}

/** A high-end Chromium desktop on a fast network. */
export const highEndChrome: NavigatorLike = {
  userAgent: UA.chromeWindows,
  language: 'en-GB',
  hardwareConcurrency: 8,
  deviceMemory: 8,
  connection: { effectiveType: '4g', rtt: 50, downlink: 10, saveData: false }
}

/** A budget Android phone. */
export const lowEndAndroid: NavigatorLike = {
  userAgent: UA.chromeAndroid,
  hardwareConcurrency: 2,
  deviceMemory: 1,
  connection: { effectiveType: '3g', rtt: 400, downlink: 1.5, saveData: false }
}

/** Safari exposes neither deviceMemory nor connection. */
export const safariIPhone: NavigatorLike = {
  userAgent: UA.safariIPhone,
  language: 'en-US',
  hardwareConcurrency: 4
}

type Globals = Record<string, unknown>

/**
 * Run `fn` with some globals replaced, then put the originals back, even
 * on Node versions where `navigator` is a built-in getter.
 */
export const withGlobals = (overrides: Globals, fn: () => void): void => {
  const g = globalThis as unknown as Globals
  const saved = Object.keys(overrides).map(
    (key) => [key, Object.getOwnPropertyDescriptor(g, key)] as const
  )
  for (const [key, value] of Object.entries(overrides)) {
    Object.defineProperty(g, key, {
      value,
      configurable: true,
      writable: true,
      enumerable: true
    })
  }
  try {
    fn()
  } finally {
    for (const [key, descriptor] of saved) {
      if (descriptor === undefined) {
        Reflect.deleteProperty(g, key)
      } else {
        Object.defineProperty(g, key, descriptor)
      }
    }
  }
}

/** A Network Information object whose changes the test controls. */
export class FakeConnection implements NetworkInformationLike {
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
