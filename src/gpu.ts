import type { GpuInfo, Tier } from './types.js'

/** Renderer names that hide the real GPU. */
const MASKED = /^(?:Apple GPU|WebKit WebGL|Generic Renderer|Mozilla)$/i

const SOFTWARE =
  /SwiftShader|llvmpipe|softpipe|Software Rasterizer|Microsoft Basic Render|Mesa OffScreen/i

/** Old or entry-level GPUs: early Mali, Adreno 200 to 500 series, PowerVR SGX, Intel GMA. */
const LOW =
  /Mali-(?:[2-4]\d\d|T\d+)\b|Adreno[^\d]{0,8}[2-5]\d\d\b|PowerVR SGX|Intel.{0,12}GMA/i

/** Discrete desktop GPUs, Apple silicon, and recent flagship mobile GPUs. */
const HIGH =
  /GeForce (?:GTX|RTX)|NVIDIA RTX|Quadro|Radeon (?:RX|Pro)|Intel.{0,12}Arc|Apple M\d|Apple A1[5-9]|Adreno[^\d]{0,8}[7-9]\d\d\b|Mali-G7\d\d|Immortalis/i

/**
 * Heuristic GPU tier from a WebGL renderer string. This is a name match,
 * not a benchmark; for benchmark-based GPU tiers see `detect-gpu`.
 */
export const classifyGpu = (renderer: string | null): Tier => {
  if (renderer === null || renderer.trim() === '') return 'unknown'
  if (MASKED.test(renderer.trim())) return 'unknown'
  if (SOFTWARE.test(renderer)) return 'low-end'
  if (LOW.test(renderer)) return 'low-end'
  if (HIGH.test(renderer)) return 'high-end'
  return 'mid-range'
}

interface WebGLLike {
  RENDERER: number
  VENDOR: number
  getParameter: (parameter: number) => unknown
  getExtension: (name: string) => unknown
}

interface DebugRendererInfo {
  UNMASKED_RENDERER_WEBGL: number
  UNMASKED_VENDOR_WEBGL: number
}

interface LoseContext {
  loseContext: () => void
}

interface CanvasLike {
  getContext: (contextId: string) => unknown
}

interface GpuGlobals {
  document?: { createElement?: (tagName: string) => unknown }
  OffscreenCanvas?: new (width: number, height: number) => CanvasLike
}

const createCanvas = (): CanvasLike | null => {
  const g = globalThis as unknown as GpuGlobals
  if (typeof g.document?.createElement === 'function') {
    return g.document.createElement('canvas') as CanvasLike
  }
  if (typeof g.OffscreenCanvas === 'function') {
    return new g.OffscreenCanvas(1, 1)
  }
  return null
}

const asString = (value: unknown): string | null =>
  typeof value === 'string' && value.trim() !== '' ? value : null

const readGpu = (): GpuInfo | null => {
  const canvas = createCanvas()
  if (canvas === null || typeof canvas.getContext !== 'function') return null
  const gl = canvas.getContext('webgl') as WebGLLike | null
  if (gl === null || typeof gl.getParameter !== 'function') return null
  try {
    let renderer = asString(gl.getParameter(gl.RENDERER))
    let vendor = asString(gl.getParameter(gl.VENDOR))
    // Firefox already returns the real (sanitised) renderer and warns that
    // the debug extension is deprecated, so only ask for it when masked.
    if (renderer === null || MASKED.test(renderer)) {
      const info = gl.getExtension(
        'WEBGL_debug_renderer_info'
      ) as DebugRendererInfo | null
      if (info !== null) {
        renderer = asString(gl.getParameter(info.UNMASKED_RENDERER_WEBGL))
        vendor = asString(gl.getParameter(info.UNMASKED_VENDOR_WEBGL)) ?? vendor
      }
    }
    return { renderer, vendor, tier: classifyGpu(renderer) }
  } finally {
    const lose = gl.getExtension('WEBGL_lose_context') as LoseContext | null
    lose?.loseContext()
  }
}

let cached: GpuInfo | null | undefined

/**
 * Detect the GPU through WebGL. Returns `null` without WebGL (servers,
 * blocked WebGL). The result is cached because creating a WebGL context
 * is not free and the GPU does not change.
 */
export const detectGpu = (): GpuInfo | null => {
  if (cached === undefined) {
    try {
      cached = readGpu()
    } catch {
      cached = null
    }
  }
  return cached
}

/** For tests: forget the cached GPU result. */
export const resetGpuCache = (): void => {
  cached = undefined
}
