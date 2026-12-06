import type { EffectiveType, NavigatorLike, Signals } from './types.js'

const EFFECTIVE_TYPES: readonly EffectiveType[] = ['slow-2g', '2g', '3g', '4g']

/** A finite, non-negative number, or null. Accepts numeric strings (headers). */
export const toNumber = (value: unknown): number | null => {
  let n = NaN
  if (typeof value === 'number') n = value
  else if (typeof value === 'string' && value.trim() !== '') n = Number(value)
  return Number.isFinite(n) && n >= 0 ? n : null
}

/** Like {@link toNumber}, but 0 is treated as "unknown" (e.g. hardwareConcurrency). */
export const toPositiveNumber = (value: unknown): number | null => {
  const n = toNumber(value)
  return n !== null && n > 0 ? n : null
}

export const toEffectiveType = (value: unknown): EffectiveType | null => {
  if (typeof value !== 'string') return null
  const normalised = value.trim().toLowerCase()
  return EFFECTIVE_TYPES.find((t) => t === normalised) ?? null
}

export const toBoolean = (value: unknown): boolean | null =>
  typeof value === 'boolean' ? value : null

export const EMPTY_SIGNALS: Readonly<Signals> = Object.freeze({
  cores: null,
  memoryGB: null,
  effectiveType: null,
  rtt: null,
  downlink: null,
  saveData: null
})

/**
 * Read signals from a navigator. Every API here is optional:
 * `deviceMemory` and `connection` only exist in Chromium-based browsers.
 */
export const signalsFromNavigator = (nav: NavigatorLike): Signals => {
  const connection = nav.connection
  return {
    cores: toPositiveNumber(nav.hardwareConcurrency),
    memoryGB: toPositiveNumber(nav.deviceMemory),
    effectiveType: toEffectiveType(connection?.effectiveType),
    rtt: toNumber(connection?.rtt),
    downlink: toNumber(connection?.downlink),
    saveData: toBoolean(connection?.saveData)
  }
}
