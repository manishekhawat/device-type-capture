import type {
  DeviceTypeCaptureResult,
  Hints,
  Tier,
  UserPreferences,
  VideoCapabilities
} from './types.js'

export interface HintsInput {
  tier: Tier
  networkTier: Tier
  saveData: boolean | null
  preferences: UserPreferences
  gpuTier?: Tier
  /** From Media Capabilities: video that will not decode smoothly is not autoplayed. */
  video?: VideoCapabilities
}

/**
 * Turn tiers and preferences into concrete decisions. User preferences
 * (Save-Data, reduced data, reduced motion) always win over the tier.
 */
export const getHints = (input: HintsInput): Hints => {
  const { tier, networkTier, saveData, preferences, gpuTier, video } = input
  const savingData = saveData === true || preferences.reducedData === true
  const reducedMotion = preferences.reducedMotion === true
  const slowNetwork = networkTier === 'low-end'
  const videoPlaysWell = video?.supported !== false && video?.smooth !== false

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
      tier === 'high-end' &&
      !savingData &&
      !reducedMotion &&
      !slowNetwork &&
      videoPlaysWell,
    prefetch:
      (tier === 'high-end' || tier === 'mid-range') &&
      !savingData &&
      !slowNetwork
  }
}

/** Recompute the hints of an existing result, for example after adding `video`. */
export const hintsFor = (
  result: Omit<DeviceTypeCaptureResult, 'hints'>
): Hints =>
  getHints({
    tier: result.tier,
    networkTier: result.networkTier,
    saveData: result.tierDetails.saveDataMode,
    preferences: result.preferences,
    gpuTier: result.gpu?.tier,
    video: result.video
  })
