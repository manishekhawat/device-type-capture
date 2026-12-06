import { describe, expect, test } from '@jest/globals'
import {
  deviceTypeCapture,
  getHints,
  preferencesFromMatchMedia
} from '../index.js'
import type { HintsInput, MatchMedia } from '../index.js'
import { highEndChrome, withGlobals } from './fixtures.js'

/** A matchMedia that matches exactly the given queries. */
const mediaMatching =
  (...queries: string[]): MatchMedia =>
    (query) => ({ matches: queries.includes(query) })

describe('preferencesFromMatchMedia', () => {
  test('reduce, no-preference and unsupported', () => {
    expect(
      preferencesFromMatchMedia(
        mediaMatching(
          '(prefers-reduced-motion: reduce)',
          '(prefers-reduced-data: no-preference)'
        )
      )
    ).toEqual({ reducedMotion: true, reducedData: false })
    // Neither query matches when the browser does not know the feature.
    expect(preferencesFromMatchMedia(mediaMatching())).toEqual({
      reducedMotion: null,
      reducedData: null
    })
  })

  test('no matchMedia, or one that throws', () => {
    expect(preferencesFromMatchMedia(undefined)).toEqual({
      reducedMotion: null,
      reducedData: null
    })
    const throwing: MatchMedia = () => {
      throw new Error('unsupported')
    }
    expect(preferencesFromMatchMedia(throwing).reducedMotion).toBeNull()
  })

  test('deviceTypeCapture reads the global matchMedia in a browser', () => {
    withGlobals(
      {
        window: {},
        document: {},
        navigator: highEndChrome,
        matchMedia: mediaMatching('(prefers-reduced-motion: reduce)')
      },
      () => {
        const result = deviceTypeCapture()
        expect(result.preferences.reducedMotion).toBe(true)
        expect(result.hints.animations).toBe('none')
        expect(result.hints.autoplayVideo).toBe(false)
      }
    )
  })

  test('an injected matchMedia wins', () => {
    const result = deviceTypeCapture({
      navigator: highEndChrome,
      matchMedia: mediaMatching('(prefers-reduced-data: reduce)')
    })
    expect(result.preferences.reducedData).toBe(true)
    expect(result.hints.imageQuality).toBe('low')
  })
})

describe('getHints', () => {
  const base: HintsInput = {
    tier: 'high-end',
    networkTier: 'high-end',
    saveData: false,
    preferences: { reducedMotion: false, reducedData: false }
  }

  test('high-end gets the full experience', () => {
    expect(getHints(base)).toEqual({
      imageQuality: 'high',
      maxImageDensity: 3,
      animations: 'full',
      autoplayVideo: true,
      prefetch: true
    })
  })

  test('mid-range', () => {
    expect(getHints({ ...base, tier: 'mid-range' })).toEqual({
      imageQuality: 'medium',
      maxImageDensity: 2,
      animations: 'full',
      autoplayVideo: false,
      prefetch: true
    })
  })

  test('low-end', () => {
    expect(getHints({ ...base, tier: 'low-end' })).toEqual({
      imageQuality: 'low',
      maxImageDensity: 1,
      animations: 'reduced',
      autoplayVideo: false,
      prefetch: false
    })
  })

  test('unknown stays conservative but not degraded', () => {
    expect(getHints({ ...base, tier: 'unknown' })).toEqual({
      imageQuality: 'medium',
      maxImageDensity: 2,
      animations: 'full',
      autoplayVideo: false,
      prefetch: false
    })
  })

  test('Save-Data or reduced data overrides a high-end tier', () => {
    for (const input of [
      { ...base, saveData: true },
      { ...base, preferences: { reducedMotion: false, reducedData: true } }
    ]) {
      const hints = getHints(input)
      expect(hints.imageQuality).toBe('low')
      expect(hints.maxImageDensity).toBe(1)
      expect(hints.autoplayVideo).toBe(false)
      expect(hints.prefetch).toBe(false)
    }
  })

  test('reduced motion turns animations and autoplay off', () => {
    const hints = getHints({
      ...base,
      preferences: { reducedMotion: true, reducedData: null }
    })
    expect(hints.animations).toBe('none')
    expect(hints.autoplayVideo).toBe(false)
    expect(hints.imageQuality).toBe('high')
  })

  test('a slow network stops autoplay and prefetch', () => {
    const hints = getHints({ ...base, networkTier: 'low-end' })
    expect(hints.autoplayVideo).toBe(false)
    expect(hints.prefetch).toBe(false)
  })

  test('a low-end GPU reduces animations', () => {
    expect(getHints({ ...base, gpuTier: 'low-end' }).animations).toBe(
      'reduced'
    )
  })
})
