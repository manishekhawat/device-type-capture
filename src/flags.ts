import type { DeviceTypeCaptureResult } from './types.js'

export interface FlagAttributeOptions {
  /**
   * Prefix for every attribute name. Default `'device'`, giving
   * `deviceTier`, `deviceHardwareTier` and so on. Pass `''` for bare names
   * (`tier`, `hardwareTier`, ...).
   */
  prefix?: string
}

export type FlagAttributes = Record<string, string | boolean>

/**
 * The documented attribute names (without prefix) and where each value
 * comes from. Missing (`null`) values are left out rather than sent.
 */
type Read = (result: DeviceTypeCaptureResult) => string | boolean | null | undefined

const ATTRIBUTES: Array<[string, Read]> = [
  ['Tier', (r) => r.tier],
  ['HardwareTier', (r) => r.deviceTier],
  ['NetworkTier', (r) => r.networkTier],
  ['TierConfidence', (r) => r.confidence],
  ['SaveData', (r) => r.tierDetails.saveDataMode],
  ['ReducedMotion', (r) => r.preferences.reducedMotion],
  ['ReducedData', (r) => r.preferences.reducedData],
  ['GpuTier', (r) => r.gpu?.tier]
]

const attributeName = (prefix: string, name: string): string =>
  prefix === '' ? name.charAt(0).toLowerCase() + name.slice(1) : prefix + name

/**
 * Flat attributes for any feature-flag or experimentation tool, using the
 * documented naming scheme.
 *
 * @example
 * toFlagAttributes(deviceTypeCapture())
 * // { deviceTier: 'high-end', deviceHardwareTier: 'high-end', deviceNetworkTier: 'high-end', ... }
 */
export const toFlagAttributes = (
  result: DeviceTypeCaptureResult,
  options: FlagAttributeOptions = {}
): FlagAttributes => {
  const prefix = options.prefix ?? 'device'
  const attributes: FlagAttributes = {}
  for (const [name, read] of ATTRIBUTES) {
    const value = read(result)
    if (value !== null && value !== undefined) {
      attributes[attributeName(prefix, name)] = value
    }
  }
  return attributes
}

/** A LaunchDarkly context: single-kind (`{ kind: 'user', key, ... }`) or multi-kind. */
export interface LaunchDarklyContextLike {
  kind: string
  [attribute: string]: unknown
}

export interface LaunchDarklyOptions extends FlagAttributeOptions {
  /** In a multi-kind context, the kind to add the attributes to. Default `'user'`. */
  contextKind?: string
}

/**
 * Return a copy of a LaunchDarkly context with the device attributes added,
 * ready for `client.identify(context)` or the SDK's initial context.
 */
export const withLaunchDarklyAttributes = <T extends LaunchDarklyContextLike>(
  context: T,
  result: DeviceTypeCaptureResult,
  options: LaunchDarklyOptions = {}
): T => {
  const attributes = toFlagAttributes(result, options)
  if (context.kind !== 'multi') return { ...context, ...attributes }
  const kind = options.contextKind ?? 'user'
  const single = context[kind]
  if (typeof single !== 'object' || single === null) return context
  return { ...context, [kind]: { ...single, ...attributes } }
}

/** A Statsig user (`{ userID, custom, ... }`). */
export interface StatsigUserLike {
  custom?: Record<string, unknown>
  [field: string]: unknown
}

/**
 * Return a copy of a Statsig user with the device attributes added to
 * `custom`, ready for `updateUser`/`updateUserAsync` or initialisation.
 */
export const withStatsigAttributes = <T extends StatsigUserLike>(
  user: T,
  result: DeviceTypeCaptureResult,
  options: FlagAttributeOptions = {}
): T & { custom: Record<string, unknown> } => ({
  ...user,
  custom: { ...user.custom, ...toFlagAttributes(result, options) }
})

/** The two GrowthBook instance methods this helper uses. */
export interface GrowthBookLike {
  getAttributes: () => Record<string, unknown>
  setAttributes: (attributes: Record<string, unknown>) => unknown
}

/**
 * Merge the device attributes into a GrowthBook instance's attributes.
 * Returns whatever `setAttributes` returns (a Promise in recent SDKs).
 */
export const applyGrowthBookAttributes = (
  growthbook: GrowthBookLike,
  result: DeviceTypeCaptureResult,
  options: FlagAttributeOptions = {}
): unknown =>
  growthbook.setAttributes({
    ...growthbook.getAttributes(),
    ...toFlagAttributes(result, options)
  })
