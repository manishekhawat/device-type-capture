import type { GpuInfo, Tier } from './types.js'

/** The parts of detect-gpu's `getGPUTier()` result this adapter reads. */
export interface DetectGpuResultLike {
  /** 0 to 3: under 15 fps (or blocked), 15+, 30+ and 60+ fps. */
  tier: number
  type: string
  gpu?: string
  fps?: number
}

const BY_TIER: Record<number, Tier> = {
  0: 'low-end',
  1: 'low-end',
  2: 'mid-range',
  3: 'high-end'
}

/**
 * Convert a detect-gpu result into this library's `GpuInfo`, to pass as
 * the `gpu` option. Results detect-gpu could not benchmark (server
 * rendering, benchmark download failed) become `unknown`.
 *
 * @example
 * import { getGPUTier } from 'detect-gpu'
 * const gpu = gpuFromDetectGpu(await getGPUTier())
 * const result = deviceTypeCapture({ gpu })
 */
export const gpuFromDetectGpu = (result: DetectGpuResultLike): GpuInfo => {
  let tier: Tier = BY_TIER[result.tier] ?? 'unknown'
  if (result.type === 'SSR' || result.type === 'BENCHMARK_FETCH_FAILED') {
    tier = 'unknown'
  }
  const info: GpuInfo = { renderer: result.gpu ?? null, vendor: null, tier }
  if (typeof result.fps === 'number' && Number.isFinite(result.fps)) {
    info.fps = result.fps
  }
  return info
}
