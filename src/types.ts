import type { ObservedPerformance } from './observed.js'

/** Overall capability class. `unknown` means there was not enough signal to decide. */
export type Tier = 'low-end' | 'mid-range' | 'high-end' | 'unknown'

/** Short form of {@link Tier}, kept for backwards compatibility with v1/v2. */
export type TierLevel = 'L' | 'M' | 'H' | 'unknown'

/** How many of the key signals (CPU cores, memory, network) were available. */
export type Confidence = 'high' | 'medium' | 'low' | 'none'

/**
 * Where the code ran. On `server` the global `navigator` describes the
 * server, not the user, so it is never read.
 */
export type Runtime = 'browser' | 'worker' | 'server'

/** Values of `NetworkInformation.effectiveType` / the `ECT` client hint. */
export type EffectiveType = 'slow-2g' | '2g' | '3g' | '4g'

export type BrowserName =
  | 'Chrome'
  | 'Chromium'
  | 'Edge'
  | 'Firefox'
  | 'Safari'
  | 'Opera'
  | 'Samsung Internet'
  | 'Brave'
  | 'IE'
  | 'Unknown'

export type Platform =
  | 'Windows'
  | 'macOS'
  | 'iOS'
  | 'Android'
  | 'ChromeOS'
  | 'Linux'
  | 'Unknown'

/** The raw inputs the classifier works from. `null` means "not available". */
export interface Signals {
  /** Logical CPU cores (`navigator.hardwareConcurrency`). */
  cores: number | null
  /** Approximate RAM in GB (`navigator.deviceMemory`, Chromium only, rounded). */
  memoryGB: number | null
  effectiveType: EffectiveType | null
  /** Round-trip time estimate in ms. */
  rtt: number | null
  /** Downlink estimate in Mbit/s. */
  downlink: number | null
  /** The user has asked the browser to reduce data usage. */
  saveData: boolean | null
}

export interface DeviceThresholds {
  /** A device with this many cores or fewer is low-end. Default 2. */
  lowMaxCores: number
  /** A device with this much memory (GB) or less is low-end. Default 2. */
  lowMaxMemoryGB: number
  /** High-end needs at least this many cores... Default 4. */
  highMinCores: number
  /** ...and at least this much memory (GB). Default 6, i.e. Chrome's 8 GB bucket. */
  highMinMemoryGB: number
}

export interface NetworkThresholds {
  /** Effective types treated as a low-end network. Default `['slow-2g', '2g']`. */
  lowEffectiveTypes: EffectiveType[]
  /** Effective types treated as a high-end network. Default `['4g']`. */
  highEffectiveTypes: EffectiveType[]
  /** When only RTT is known: at or above this (ms) is low-end. Default 1400. */
  lowMinRtt: number
  /** When only RTT is known: at or below this (ms) is high-end. Default 270. */
  highMaxRtt: number
  /** Treat Save-Data as a low-end network. Default `true`. */
  saveDataIsLow: boolean
}

export interface Thresholds {
  device: DeviceThresholds
  network: NetworkThresholds
}

export interface ThresholdOverrides {
  device?: Partial<DeviceThresholds>
  network?: Partial<NetworkThresholds>
}

export interface Classification {
  /** Combined tier: the lower of device and network when both are known. */
  tier: Tier
  tierLevel: TierLevel
  /** Hardware only (CPU and memory). Stable for the device. */
  deviceTier: Tier
  /** Network only (effective type, RTT, Save-Data). Can change at any time. */
  networkTier: Tier
  confidence: Confidence
}

/** Shape of `NetworkInformation` that this library reads. */
export interface NetworkInformationLike {
  effectiveType?: string
  rtt?: number
  downlink?: number
  saveData?: boolean
  addEventListener?: (type: 'change', listener: () => void) => void
  removeEventListener?: (type: 'change', listener: () => void) => void
}

export interface UserAgentBrand {
  brand: string
  version: string
}

/** Shape of `NavigatorUAData` (User-Agent Client Hints) that this library reads. */
export interface UserAgentDataLike {
  brands?: UserAgentBrand[]
  mobile?: boolean
  platform?: string
}

/** Shape of `Navigator` that this library reads. Every field is optional. */
export interface NavigatorLike {
  userAgent?: string
  language?: string
  hardwareConcurrency?: number
  deviceMemory?: number
  connection?: NetworkInformationLike
  userAgentData?: UserAgentDataLike
  mediaCapabilities?: MediaCapabilitiesLike
}

export interface ScreenLike {
  width?: number
  height?: number
}

export interface ClientInfo {
  userAgent: string | null
  language: string | null
  platform: Platform
  mobile: boolean | null
  browserName: BrowserName
  /** Full version where the user agent exposes it, otherwise the major version. */
  browserVersion: string | null
  screenWidth: number | null
  screenHeight: number | null
}

export interface TierDetails {
  cpu: number | null
  ram: number | null
  connection: EffectiveType | null
  connectionRTT: number | null
  connectionDownlink: number | null
  saveDataMode: boolean | null
}

/** User preferences that should shape the experience regardless of tier. */
export interface UserPreferences {
  /** `prefers-reduced-motion: reduce`. `null` when it cannot be read. */
  reducedMotion: boolean | null
  /** `prefers-reduced-data: reduce`. `null` when it cannot be read. */
  reducedData: boolean | null
}

export interface GpuInfo {
  /** WebGL renderer string, e.g. `ANGLE (Apple, ANGLE Metal Renderer: Apple M2, ...)`. */
  renderer: string | null
  vendor: string | null
  /** Estimated frame rate, when the GPU info came from detect-gpu benchmarks. */
  fps?: number
  /**
   * Heuristic tier from the renderer name: software renderers and old
   * mobile GPUs are low-end, discrete and recent Apple/flagship mobile
   * GPUs are high-end, masked names (Safari reports "Apple GPU") are unknown.
   */
  tier: Tier
}

export type ImageQuality = 'low' | 'medium' | 'high'

export type AnimationLevel = 'none' | 'reduced' | 'full'

/** Concrete suggestions derived from the tiers and user preferences. */
export interface Hints {
  imageQuality: ImageQuality
  /** Highest image pixel density worth sending (1x, 2x or 3x). */
  maxImageDensity: 1 | 2 | 3
  animations: AnimationLevel
  autoplayVideo: boolean
  /** Prefetch likely next pages and below-the-fold assets. */
  prefetch: boolean
}

/** Result of `navigator.mediaCapabilities.decodingInfo()`; `null` when unknown. */
export interface VideoCapabilities {
  supported: boolean | null
  smooth: boolean | null
  powerEfficient: boolean | null
}

/** The video you intend to play, as Media Capabilities describes it. */
export interface VideoQuery {
  /** MIME type with codecs, e.g. `video/mp4; codecs="avc1.640028"`. */
  contentType: string
  width: number
  height: number
  /** Bits per second. */
  bitrate: number
  framerate: number
}

export interface MediaDecodingConfigurationLike {
  type: 'file' | 'media-source'
  video: VideoQuery
}

export interface MediaCapabilitiesInfoLike {
  supported: boolean
  smooth: boolean
  powerEfficient: boolean
}

/** Shape of `navigator.mediaCapabilities` that this library reads. */
export interface MediaCapabilitiesLike {
  decodingInfo: (
    configuration: MediaDecodingConfigurationLike
  ) => Promise<MediaCapabilitiesInfoLike>
}

export interface DeviceTypeCaptureResult extends Classification {
  runtime: Runtime
  /** Milliseconds since the epoch when the capture ran. */
  timestamp: number
  tierDetails: TierDetails
  preferences: UserPreferences
  hints: Hints
  /** Present with `includeGpu: true` (and WebGL), or when `gpu` was passed in. */
  gpu?: GpuInfo
  /** Only present on results from `deviceTypeCaptureAsync`. */
  video?: VideoCapabilities
  /**
   * Present when `observed` was passed (for example from
   * `createPerformanceMonitor`). A known observed tier lowers `tier` if the
   * page is struggling, and sets it where the signals could not.
   */
  observed?: ObservedPerformance
  /** Only present when `includeClientInfo: true` was passed. */
  clientInfo?: ClientInfo
}

export type MatchMedia = (query: string) => { matches: boolean }

export interface DeviceTypeCaptureOptions {
  /** Override any of the default thresholds. */
  thresholds?: ThresholdOverrides
  /**
   * Also return user agent, language, platform and screen size. Off by
   * default because these fields together are a fingerprinting surface.
   */
  includeClientInfo?: boolean
  /**
   * Report this tier instead of `unknown` in `tier`/`tierLevel`
   * (for example `'mid-range'`). `deviceTier` and `networkTier` stay raw.
   */
  unknownAs?: Exclude<Tier, 'unknown'>
  /**
   * Also detect the GPU through WebGL and return `gpu`. Off by default: it
   * creates a WebGL context (a few milliseconds, cached after the first
   * call) and the renderer name is a fingerprinting surface.
   */
  includeGpu?: boolean
  /**
   * Use this GPU information instead of detecting it, for example the
   * result of detect-gpu converted with `gpuFromDetectGpu`.
   */
  gpu?: GpuInfo
  /** A measurement from `createPerformanceMonitor().get()`. See `DeviceTypeCaptureResult.observed`. */
  observed?: ObservedPerformance
  /** Use this navigator instead of the global one (tests, iframes, workers). */
  navigator?: NavigatorLike
  /** Use this `matchMedia` instead of the global one. */
  matchMedia?: MatchMedia
  /** Use this screen instead of the global one. */
  screen?: ScreenLike
  /** Clock used for `timestamp`. Defaults to `Date.now`. */
  now?: () => number
}

/** Fetch `Headers`, or a plain object such as Node's `IncomingHttpHeaders`. */
export type HeadersLike =
  | HeaderGetter
  | Record<string, string | string[] | undefined>

export interface HeaderGetter {
  get: (name: string) => string | null
}
