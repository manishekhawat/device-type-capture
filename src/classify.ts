import type {
  Classification,
  Confidence,
  DeviceThresholds,
  DeviceTypeCaptureOptions,
  NetworkThresholds,
  Signals,
  Thresholds,
  ThresholdOverrides,
  Tier,
  TierLevel
} from './types.js'

export const DEFAULT_THRESHOLDS: Readonly<Thresholds> = Object.freeze({
  device: Object.freeze({
    lowMaxCores: 2,
    lowMaxMemoryGB: 2,
    highMinCores: 4,
    highMinMemoryGB: 6
  }),
  network: Object.freeze({
    lowEffectiveTypes: ['slow-2g', '2g'],
    highEffectiveTypes: ['4g'],
    lowMinRtt: 1400,
    highMaxRtt: 270,
    saveDataIsLow: true
  })
}) as Readonly<Thresholds>

const RANK: Record<Tier, number> = {
  'low-end': 0,
  'mid-range': 1,
  'high-end': 2,
  unknown: -1
}

const LEVEL: Record<Tier, TierLevel> = {
  'low-end': 'L',
  'mid-range': 'M',
  'high-end': 'H',
  unknown: 'unknown'
}

export const resolveThresholds = (
  overrides: ThresholdOverrides = {}
): Thresholds => ({
  device: { ...DEFAULT_THRESHOLDS.device, ...overrides.device },
  network: { ...DEFAULT_THRESHOLDS.network, ...overrides.network }
})

/**
 * Hardware tier. Either constrained signal on its own makes a device
 * low-end; high-end needs both cores and memory, because a lot of cores
 * with little memory (or the reverse) is not a high-end device.
 */
export const classifyDevice = (
  signals: Pick<Signals, 'cores' | 'memoryGB'>,
  t: DeviceThresholds
): Tier => {
  const { cores, memoryGB } = signals
  if (cores === null && memoryGB === null) return 'unknown'
  if (
    (cores !== null && cores <= t.lowMaxCores) ||
    (memoryGB !== null && memoryGB <= t.lowMaxMemoryGB)
  ) {
    return 'low-end'
  }
  // Safari and Firefox do not expose memory, and may limit the core count
  // for privacy. Cores alone cannot tell mid-range from high-end, so say so
  // instead of guessing.
  if (memoryGB === null) return 'unknown'
  // Memory alone (the Device-Memory client hint on a server) is a usable
  // signal; when cores are known they must agree.
  const enoughCores = cores === null || cores >= t.highMinCores
  return enoughCores && memoryGB >= t.highMinMemoryGB ? 'high-end' : 'mid-range'
}

/** Network tier. Save-Data wins, then effective type, then raw RTT. */
export const classifyNetwork = (
  signals: Pick<Signals, 'effectiveType' | 'rtt' | 'saveData'>,
  t: NetworkThresholds
): Tier => {
  const { effectiveType, rtt, saveData } = signals
  if (saveData === true && t.saveDataIsLow) return 'low-end'
  if (effectiveType !== null) {
    if (t.lowEffectiveTypes.includes(effectiveType)) return 'low-end'
    if (t.highEffectiveTypes.includes(effectiveType)) return 'high-end'
    return 'mid-range'
  }
  if (rtt !== null) {
    if (rtt >= t.lowMinRtt) return 'low-end'
    if (rtt <= t.highMaxRtt) return 'high-end'
    return 'mid-range'
  }
  return 'unknown'
}

/**
 * Combined tier, built for adaptive loading: serve the lighter experience
 * if either the device or the network is constrained.
 */
export const combineTiers = (deviceTier: Tier, networkTier: Tier): Tier => {
  if (deviceTier !== 'unknown' && networkTier !== 'unknown') {
    return RANK[deviceTier] <= RANK[networkTier] ? deviceTier : networkTier
  }
  if (deviceTier !== 'unknown') return deviceTier
  // A fast network says nothing about the device; a slow one is still a
  // reason to serve less.
  return networkTier === 'low-end' ? 'low-end' : 'unknown'
}

const confidenceFor = (signals: Signals): Confidence => {
  const available = [
    signals.cores !== null,
    signals.memoryGB !== null,
    signals.effectiveType !== null || signals.rtt !== null
  ].filter(Boolean).length
  const byCount: Confidence[] = ['none', 'low', 'medium', 'high']
  return byCount[available] ?? 'none'
}

export const toTierLevel = (tier: Tier): TierLevel => LEVEL[tier]

/**
 * Classify a set of signals you collected yourself (for example from an
 * analytics payload). Pure: no globals are read.
 */
export const classifySignals = (
  signals: Signals,
  options: Pick<DeviceTypeCaptureOptions, 'thresholds' | 'unknownAs'> = {}
): Classification => {
  const t = resolveThresholds(options.thresholds)
  const deviceTier = classifyDevice(signals, t.device)
  const networkTier = classifyNetwork(signals, t.network)
  let tier = combineTiers(deviceTier, networkTier)
  if (tier === 'unknown' && options.unknownAs !== undefined) {
    tier = options.unknownAs
  }
  return {
    tier,
    tierLevel: toTierLevel(tier),
    deviceTier,
    networkTier,
    confidence: confidenceFor(signals)
  }
}
