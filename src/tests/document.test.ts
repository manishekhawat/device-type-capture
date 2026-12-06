import { describe, expect, test } from '@jest/globals'
import {
  applyToDocument,
  bindToDocument,
  deviceTypeCapture,
  documentAttributes,
  getInlineScript
} from '../index.js'
import type { MatchMedia, NavigatorLike, ThresholdOverrides } from '../index.js'
import { FakeConnection, highEndChrome, withGlobals } from './fixtures.js'

/** An element that records its attributes. */
const fakeElement = (): {
  attributes: Map<string, string>
  setAttribute: (name: string, value: string) => void
  removeAttribute: (name: string) => void
} => {
  const attributes = new Map<string, string>()
  return {
    attributes,
    setAttribute: (name, value) => {
      attributes.set(name, value)
    },
    removeAttribute: (name) => {
      attributes.delete(name)
    }
  }
}

describe('applyToDocument', () => {
  test('sets the documented data attributes and removes unknown ones', () => {
    const element = fakeElement()
    element.setAttribute('data-device-reduced-motion', 'true')
    applyToDocument(deviceTypeCapture({ navigator: highEndChrome }), {
      element
    })
    expect(Object.fromEntries(element.attributes)).toEqual({
      'data-device-tier': 'high-end',
      'data-device-hardware-tier': 'high-end',
      'data-device-network-tier': 'high-end',
      'data-device-image-quality': 'high',
      'data-device-animations': 'full',
      'data-device-save-data': 'false'
    })
  })

  test('custom prefix, and a no-op without a document', () => {
    const element = fakeElement()
    applyToDocument(deviceTypeCapture({ navigator: highEndChrome }), {
      element,
      prefix: 'data-x-'
    })
    expect(element.attributes.get('data-x-tier')).toBe('high-end')
    applyToDocument(deviceTypeCapture())
  })

  test('bindToDocument keeps the attributes current', () => {
    const connection = new FakeConnection()
    const element = fakeElement()
    withGlobals(
      { window: {}, document: { documentElement: element } },
      () => {
        const stop = bindToDocument({
          navigator: { ...highEndChrome, connection }
        })
        expect(element.attributes.get('data-device-tier')).toBe('high-end')
        connection.change('2g', 1800)
        expect(element.attributes.get('data-device-tier')).toBe('low-end')
        expect(element.attributes.get('data-device-image-quality')).toBe('low')
        stop()
        expect(connection.listenerCount).toBe(0)
      }
    )
  })
})

/** Runs the inline script against fake globals and returns its attributes. */
const runInline = (
  script: string,
  navigator: NavigatorLike,
  matchMedia?: MatchMedia
): Record<string, string> => {
  const element = fakeElement()
  // eslint-disable-next-line no-new-func
  const run = new Function('document', 'navigator', 'window', script)
  run({ documentElement: element }, navigator, matchMedia === undefined ? {} : { matchMedia })
  return Object.fromEntries(element.attributes)
}

const expected = (
  navigator: NavigatorLike,
  matchMedia: MatchMedia | undefined,
  options: { thresholds?: ThresholdOverrides, unknownAs?: 'mid-range' } = {}
): Record<string, string> => {
  const attributes = documentAttributes(
    deviceTypeCapture({
      navigator,
      matchMedia: matchMedia ?? (() => ({ matches: false })),
      ...options
    })
  )
  const out: Record<string, string> = {}
  for (const [name, value] of Object.entries(attributes)) {
    if (value !== null) out[`data-device-${name}`] = value
  }
  return out
}

describe('getInlineScript', () => {
  const cores = [undefined, 0, 1, 2, 4, 8]
  const memory = [undefined, 0.5, 2, 4, 8]
  const connections: Array<NavigatorLike['connection']> = [
    undefined,
    { effectiveType: '4g', rtt: 50, saveData: false },
    { effectiveType: '3g', rtt: 400 },
    { effectiveType: ' 2G ', saveData: false },
    { effectiveType: 'slow-2g', rtt: 2000 },
    { rtt: 100 },
    { rtt: 900 },
    { rtt: 3000 },
    { effectiveType: '5g', rtt: Number.NaN },
    { effectiveType: '4g', saveData: true }
  ]
  const media: Array<MatchMedia | undefined> = [
    undefined,
    (q) => ({ matches: q === '(prefers-reduced-motion: reduce)' }),
    (q) => ({
      matches:
        q === '(prefers-reduced-motion: no-preference)' ||
        q === '(prefers-reduced-data: reduce)'
    })
  ]

  test('matches deviceTypeCapture for every combination', () => {
    const script = getInlineScript()
    let checked = 0
    for (const c of cores) {
      for (const m of memory) {
        for (const connection of connections) {
          for (const matchMedia of media) {
            const navigator: NavigatorLike = {
              hardwareConcurrency: c,
              deviceMemory: m,
              connection
            }
            expect(runInline(script, navigator, matchMedia)).toEqual(
              expected(navigator, matchMedia)
            )
            checked += 1
          }
        }
      }
    }
    expect(checked).toBe(900)
  })

  test('honours thresholds, unknownAs and prefix', () => {
    const options = {
      thresholds: { device: { highMinMemoryGB: 4 } },
      unknownAs: 'mid-range' as const
    }
    const script = getInlineScript(options)
    for (const navigator of [
      { hardwareConcurrency: 4, deviceMemory: 4 },
      { hardwareConcurrency: 8 }
    ]) {
      expect(runInline(script, navigator)).toEqual(
        expected(navigator, undefined, options)
      )
    }
    const prefixed = runInline(getInlineScript({ prefix: 'data-x-' }), {})
    expect(Object.keys(prefixed).every((k) => k.startsWith('data-x-'))).toBe(
      true
    )
  })

  test('never throws, and is small', () => {
    const script = getInlineScript()
    const broken = { get hardwareConcurrency (): number { throw new Error('x') } }
    expect(() => runInline(script, broken)).not.toThrow()
    expect(script.length).toBeLessThan(2500)
  })
})
