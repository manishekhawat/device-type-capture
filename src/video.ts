import { hintsFor } from './hints.js'
import type {
  DeviceTypeCaptureResult,
  MediaCapabilitiesLike,
  VideoCapabilities,
  VideoQuery
} from './types.js'

/** 1080p30 H.264 at 5 Mbit/s. Pass your own query for your actual format. */
export const DEFAULT_VIDEO_QUERY: Readonly<VideoQuery> = Object.freeze({
  contentType: 'video/mp4; codecs="avc1.640028"',
  width: 1920,
  height: 1080,
  bitrate: 5_000_000,
  framerate: 30
})

export const UNKNOWN_VIDEO: Readonly<VideoCapabilities> = Object.freeze({
  supported: null,
  smooth: null,
  powerEfficient: null
})

const toBoolean = (value: unknown): boolean | null =>
  typeof value === 'boolean' ? value : null

/**
 * Ask the browser whether it can decode this video smoothly and
 * power-efficiently. Never rejects: where Media Capabilities is missing
 * or fails, every field is `null`.
 */
export const queryVideoCapabilities = async (
  mediaCapabilities: MediaCapabilitiesLike | undefined,
  query: VideoQuery = DEFAULT_VIDEO_QUERY
): Promise<VideoCapabilities> => {
  if (
    mediaCapabilities === undefined ||
    typeof mediaCapabilities.decodingInfo !== 'function'
  ) {
    return { ...UNKNOWN_VIDEO }
  }
  try {
    const info = await mediaCapabilities.decodingInfo({
      type: 'file',
      video: { ...query }
    })
    return {
      supported: toBoolean(info.supported),
      smooth: toBoolean(info.supported) === false ? false : toBoolean(info.smooth),
      powerEfficient: toBoolean(info.powerEfficient)
    }
  } catch {
    return { ...UNKNOWN_VIDEO }
  }
}

/** Add video capabilities to a result and recompute its hints. */
export const withVideoCapabilities = (
  result: DeviceTypeCaptureResult,
  video: VideoCapabilities
): DeviceTypeCaptureResult => {
  const next: DeviceTypeCaptureResult = { ...result, video }
  next.hints = hintsFor(next)
  return next
}
