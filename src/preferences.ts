import type { MatchMedia, UserPreferences } from './types.js'

export const NO_PREFERENCES: Readonly<UserPreferences> = Object.freeze({
  reducedMotion: null,
  reducedData: null
})

/**
 * `true` for `reduce`, `false` for `no-preference`, and `null` when the
 * browser does not support the media feature (neither query matches).
 */
const readPreference = (
  matchMedia: MatchMedia,
  feature: string
): boolean | null => {
  try {
    if (matchMedia(`(${feature}: reduce)`).matches) return true
    if (matchMedia(`(${feature}: no-preference)`).matches) return false
  } catch {
    // Some embedded browsers throw on unknown media features.
  }
  return null
}

export const preferencesFromMatchMedia = (
  matchMedia: MatchMedia | undefined
): UserPreferences => {
  if (matchMedia === undefined) return { ...NO_PREFERENCES }
  return {
    reducedMotion: readPreference(matchMedia, 'prefers-reduced-motion'),
    reducedData: readPreference(matchMedia, 'prefers-reduced-data')
  }
}
