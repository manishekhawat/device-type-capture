import type { Hints, Tier, UserPreferences } from './types.js'

export interface HintsInput {
  tier: Tier
  networkTier: Tier
  saveData: boolean | null
  preferences: UserPreferences
  gpuTier?: Tier
}

/**
 * Turn tiers and preferences into concrete decisions. User preferences
 * (Save-Data, reduced data, reduced motion) always win over the tier.
 */
export const getHints = (input: HintsInput): Hints => {
  const { tier, networkTier, saveData, preferences, gpuTier } = input
  const savingData = saveData === true || preferences.reducedData === true
  const reducedMotion = preferences.reducedMotion === true
  const slowNetwork = networkTier === 'low-end'

  let imageQuality: Hints['imageQuality'] = 'medium'
  let maxImageDensity: Hints['maxImageDensity'] = 2
  if (savingData || tier === 'low-end') {
    imageQuality = 'low'
    maxImageDensity = 1
  } else if (tier === 'high-end') {
    imageQuality = 'high'
    maxImageDensity = 3
  }

  let animations: Hints['animations'] = 'full'
  if (reducedMotion) animations = 'none'
  else if (tier === 'low-end' || gpuTier === 'low-end') animations = 'reduced'

  return {
    imageQuality,
    maxImageDensity,
    animations,
    autoplayVideo:
      tier === 'high-end' && !savingData && !reducedMotion && !slowNetwork,
    prefetch:
      (tier === 'high-end' || tier === 'mid-range') &&
      !savingData &&
      !slowNetwork
  }
}
