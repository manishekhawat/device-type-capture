import { describe, expect, test } from '@jest/globals'
import {
  applyGrowthBookAttributes,
  deviceTypeCapture,
  toFlagAttributes,
  withLaunchDarklyAttributes,
  withStatsigAttributes
} from '../index.js'
import { highEndChrome, safariIPhone } from './fixtures.js'

const result = deviceTypeCapture({
  navigator: highEndChrome,
  matchMedia: (query) => ({
    matches: query === '(prefers-reduced-motion: no-preference)'
  })
})

describe('toFlagAttributes', () => {
  test('uses the documented names with the default prefix', () => {
    expect(toFlagAttributes(result)).toEqual({
      deviceTier: 'high-end',
      deviceHardwareTier: 'high-end',
      deviceNetworkTier: 'high-end',
      deviceTierConfidence: 'high',
      deviceSaveData: false,
      deviceReducedMotion: false
    })
  })

  test('leaves out unknown values and supports other prefixes', () => {
    const safari = deviceTypeCapture({ navigator: safariIPhone })
    expect(toFlagAttributes(safari, { prefix: '' })).toEqual({
      tier: 'unknown',
      hardwareTier: 'unknown',
      networkTier: 'unknown',
      tierConfidence: 'low'
    })
    expect(Object.keys(toFlagAttributes(safari, { prefix: 'dtc' }))).toEqual([
      'dtcTier',
      'dtcHardwareTier',
      'dtcNetworkTier',
      'dtcTierConfidence'
    ])
  })

  test('includes the GPU tier when present', () => {
    const withGpu = deviceTypeCapture({
      navigator: highEndChrome,
      gpu: { renderer: 'Mali-400 MP', vendor: null, tier: 'low-end' }
    })
    expect(toFlagAttributes(withGpu).deviceGpuTier).toBe('low-end')
  })
})

describe('withLaunchDarklyAttributes', () => {
  test('single-kind context', () => {
    const context = { kind: 'user', key: 'u1', name: 'Asha' }
    expect(withLaunchDarklyAttributes(context, result, { prefix: '' })).toEqual({
      ...context,
      tier: 'high-end',
      hardwareTier: 'high-end',
      networkTier: 'high-end',
      tierConfidence: 'high',
      saveData: false,
      reducedMotion: false
    })
    expect(context).toEqual({ kind: 'user', key: 'u1', name: 'Asha' })
  })

  test('multi-kind context goes into the chosen kind', () => {
    const context = {
      kind: 'multi',
      user: { key: 'u1' },
      device: { key: 'd1' }
    }
    const merged = withLaunchDarklyAttributes(context, result, {
      contextKind: 'device'
    })
    expect(merged.user).toEqual({ key: 'u1' })
    expect((merged.device as Record<string, unknown>).deviceTier).toBe(
      'high-end'
    )
    // A missing kind is left alone rather than created without a key.
    expect(
      withLaunchDarklyAttributes(context, result, { contextKind: 'org' })
    ).toBe(context)
  })
})

describe('withStatsigAttributes', () => {
  test('merges into custom and keeps existing fields', () => {
    const user = { userID: 'u1', custom: { plan: 'pro' } }
    expect(withStatsigAttributes(user, result).custom).toEqual({
      plan: 'pro',
      ...toFlagAttributes(result)
    })
    expect(withStatsigAttributes({ userID: 'u2' }, result).custom).toEqual(
      toFlagAttributes(result)
    )
  })
})

describe('applyGrowthBookAttributes', () => {
  test('merges with the instance attributes', () => {
    let attributes: Record<string, unknown> = { id: 'u1' }
    const growthbook = {
      getAttributes: () => attributes,
      setAttributes: (next: Record<string, unknown>) => {
        attributes = next
        return 'done'
      }
    }
    expect(applyGrowthBookAttributes(growthbook, result)).toBe('done')
    expect(attributes).toEqual({ id: 'u1', ...toFlagAttributes(result) })
  })
})
