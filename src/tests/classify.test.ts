import { describe, expect, test } from '@jest/globals'
import {
  DEFAULT_THRESHOLDS,
  classifyDevice,
  classifyNetwork,
  classifySignals,
  combineTiers
} from '../index.js'
import type { EffectiveType, Signals, Tier } from '../index.js'

const signals = (overrides: Partial<Signals> = {}): Signals => ({
  cores: null,
  memoryGB: null,
  effectiveType: null,
  rtt: null,
  downlink: null,
  saveData: null,
  ...overrides
})

describe('classifyDevice', () => {
  const cases: Array<[string, number | null, number | null, Tier]> = [
    ['no signals', null, null, 'unknown'],
    ['2 cores, 2 GB', 2, 2, 'low-end'],
    ['8 cores but only 2 GB', 8, 2, 'low-end'],
    ['2 cores with 8 GB', 2, 8, 'low-end'],
    ['1 GB, cores unknown', null, 1, 'low-end'],
    ['2 cores, memory unknown (old Safari)', 2, null, 'low-end'],
    ['4 cores, 4 GB', 4, 4, 'mid-range'],
    ['3 cores, 8 GB', 3, 8, 'mid-range'],
    ['4 cores, 6 GB (old high-end boundary)', 4, 6, 'high-end'],
    ['8 cores, 8 GB', 8, 8, 'high-end'],
    ['8 cores, memory unknown (Safari, Firefox)', 8, null, 'unknown'],
    ['4 GB, cores unknown (server hint)', null, 4, 'mid-range'],
    ['8 GB, cores unknown (server hint)', null, 8, 'high-end']
  ]
  for (const [name, cores, memoryGB, expected] of cases) {
    test(name, () => {
      expect(classifyDevice({ cores, memoryGB }, DEFAULT_THRESHOLDS.device)).toBe(
        expected
      )
    })
  }
})

describe('classifyNetwork', () => {
  const t = DEFAULT_THRESHOLDS.network
  const byType: Array<[EffectiveType, Tier]> = [
    ['slow-2g', 'low-end'],
    ['2g', 'low-end'],
    ['3g', 'mid-range'],
    ['4g', 'high-end']
  ]
  for (const [effectiveType, expected] of byType) {
    test(`effectiveType ${effectiveType}`, () => {
      expect(
        classifyNetwork({ effectiveType, rtt: null, saveData: null }, t)
      ).toBe(expected)
    })
  }

  test('Save-Data makes a fast network low-end', () => {
    expect(
      classifyNetwork({ effectiveType: '4g', rtt: 50, saveData: true }, t)
    ).toBe('low-end')
  })

  test('Save-Data can be ignored', () => {
    expect(
      classifyNetwork(
        { effectiveType: '4g', rtt: 50, saveData: true },
        { ...t, saveDataIsLow: false }
      )
    ).toBe('high-end')
  })

  const byRtt: Array<[number, Tier]> = [
    [50, 'high-end'],
    [270, 'high-end'],
    [600, 'mid-range'],
    [1400, 'low-end'],
    [3000, 'low-end']
  ]
  for (const [rtt, expected] of byRtt) {
    test(`RTT ${rtt} ms with no effective type`, () => {
      expect(classifyNetwork({ effectiveType: null, rtt, saveData: null }, t)).toBe(
        expected
      )
    })
  }

  test('no signals', () => {
    expect(
      classifyNetwork({ effectiveType: null, rtt: null, saveData: null }, t)
    ).toBe('unknown')
  })
})

describe('combineTiers', () => {
  const cases: Array<[Tier, Tier, Tier]> = [
    ['high-end', 'high-end', 'high-end'],
    ['high-end', 'mid-range', 'mid-range'],
    ['high-end', 'low-end', 'low-end'],
    ['low-end', 'high-end', 'low-end'],
    ['mid-range', 'unknown', 'mid-range'],
    ['unknown', 'low-end', 'low-end'],
    ['unknown', 'high-end', 'unknown'],
    ['unknown', 'mid-range', 'unknown'],
    ['unknown', 'unknown', 'unknown']
  ]
  for (const [device, network, expected] of cases) {
    test(`device ${device} + network ${network}`, () => {
      expect(combineTiers(device, network)).toBe(expected)
    })
  }
})

describe('classifySignals', () => {
  test('a cheap phone on 4G is not high-end', () => {
    const result = classifySignals(
      signals({ cores: 2, memoryGB: 4, effectiveType: '4g', rtt: 50 })
    )
    expect(result.tier).toBe('low-end')
    expect(result.deviceTier).toBe('low-end')
    expect(result.networkTier).toBe('high-end')
  })

  test('a flagship on slow Wi-Fi keeps its device tier', () => {
    const result = classifySignals(
      signals({ cores: 8, memoryGB: 8, effectiveType: '2g', rtt: 1800 })
    )
    expect(result.deviceTier).toBe('high-end')
    expect(result.networkTier).toBe('low-end')
    expect(result.tier).toBe('low-end')
    expect(result.tierLevel).toBe('L')
  })

  test('confidence reflects the signals available', () => {
    expect(classifySignals(signals()).confidence).toBe('none')
    expect(classifySignals(signals({ cores: 4 })).confidence).toBe('low')
    expect(classifySignals(signals({ cores: 4, memoryGB: 8 })).confidence).toBe(
      'medium'
    )
    expect(
      classifySignals(signals({ cores: 4, memoryGB: 8, rtt: 100 })).confidence
    ).toBe('high')
  })

  test('unknownAs replaces unknown in tier only', () => {
    const result = classifySignals(signals({ cores: 8 }), {
      unknownAs: 'mid-range'
    })
    expect(result.tier).toBe('mid-range')
    expect(result.tierLevel).toBe('M')
    expect(result.deviceTier).toBe('unknown')
  })

  test('thresholds can be overridden', () => {
    const input = signals({ cores: 4, memoryGB: 4 })
    expect(classifySignals(input).deviceTier).toBe('mid-range')
    expect(
      classifySignals(input, {
        thresholds: { device: { highMinMemoryGB: 4 } }
      }).deviceTier
    ).toBe('high-end')
    expect(
      classifySignals(input, {
        thresholds: { device: { lowMaxMemoryGB: 4 } }
      }).deviceTier
    ).toBe('low-end')
  })

  test('the defaults cannot be mutated', () => {
    expect(Object.isFrozen(DEFAULT_THRESHOLDS.device)).toBe(true)
  })
})
