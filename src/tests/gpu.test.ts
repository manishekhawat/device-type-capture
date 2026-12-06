import { afterEach, describe, expect, test } from '@jest/globals'
import { classifyGpu, detectGpu, deviceTypeCapture } from '../index.js'
import { resetGpuCache } from '../gpu.js'
import type { Tier } from '../index.js'
import { highEndChrome, withGlobals } from './fixtures.js'

describe('classifyGpu', () => {
  const cases: Array<[string | null, Tier]> = [
    [null, 'unknown'],
    ['', 'unknown'],
    ['Apple GPU', 'unknown'],
    ['WebKit WebGL', 'unknown'],
    [
      'ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)',
      'low-end'
    ],
    ['llvmpipe (LLVM 15.0.7, 256 bits)', 'low-end'],
    ['Microsoft Basic Render Driver', 'low-end'],
    ['Mali-400 MP', 'low-end'],
    ['Mali-T720', 'low-end'],
    ['Adreno (TM) 506', 'low-end'],
    ['PowerVR SGX 544MP', 'low-end'],
    [
      'ANGLE (NVIDIA, NVIDIA GeForce RTX 3070 Direct3D11 vs_5_0 ps_5_0, D3D11)',
      'high-end'
    ],
    [
      'ANGLE (AMD, AMD Radeon RX 6800 XT Direct3D11 vs_5_0 ps_5_0, D3D11)',
      'high-end'
    ],
    [
      'ANGLE (Apple, ANGLE Metal Renderer: Apple M2, Unspecified Version)',
      'high-end'
    ],
    ['Adreno (TM) 740', 'high-end'],
    ['Mali-G710', 'high-end'],
    [
      'ANGLE (Intel, Intel(R) UHD Graphics 620 Direct3D11 vs_5_0 ps_5_0, D3D11)',
      'mid-range'
    ],
    ['Adreno (TM) 619', 'mid-range'],
    ['Mali-G57 MC2', 'mid-range']
  ]
  for (const [renderer, expected] of cases) {
    test(String(renderer), () => {
      expect(classifyGpu(renderer)).toBe(expected)
    })
  }
})

interface FakeGlOptions {
  renderer: string
  unmasked?: string
}

/** A document whose canvas returns a fake WebGL context. */
const fakeDocument = (
  options: FakeGlOptions | null,
  calls: string[] = []
): Record<string, unknown> => ({
  createElement: () => ({
    getContext: () => {
      if (options === null) return null
      return {
        RENDERER: 1,
        VENDOR: 2,
        getParameter: (p: number) => {
          if (p === 1) return options.renderer
          if (p === 2) return 'Vendor'
          if (p === 3) return options.unmasked
          if (p === 4) return 'Unmasked vendor'
          return null
        },
        getExtension: (name: string) => {
          calls.push(name)
          if (name === 'WEBGL_debug_renderer_info') {
            return options.unmasked === undefined
              ? null
              : { UNMASKED_RENDERER_WEBGL: 3, UNMASKED_VENDOR_WEBGL: 4 }
          }
          if (name === 'WEBGL_lose_context') {
            return { loseContext: () => calls.push('lost') }
          }
          return null
        }
      }
    }
  })
})

describe('detectGpu', () => {
  afterEach(() => resetGpuCache())

  test('uses the plain renderer when it is not masked (Firefox)', () => {
    const calls: string[] = []
    withGlobals(
      { document: fakeDocument({ renderer: 'Mali-G710' }, calls) },
      () => {
        expect(detectGpu()).toEqual({
          renderer: 'Mali-G710',
          vendor: 'Vendor',
          tier: 'high-end'
        })
      }
    )
    expect(calls).toEqual(['WEBGL_lose_context', 'lost'])
  })

  test('unmasks with the debug extension when masked (Chrome)', () => {
    withGlobals(
      {
        document: fakeDocument({
          renderer: 'WebKit WebGL',
          unmasked: 'Adreno (TM) 506'
        })
      },
      () => {
        expect(detectGpu()).toEqual({
          renderer: 'Adreno (TM) 506',
          vendor: 'Unmasked vendor',
          tier: 'low-end'
        })
      }
    )
  })

  test('stays masked when the extension is unavailable (Safari)', () => {
    withGlobals({ document: fakeDocument({ renderer: 'Apple GPU' }) }, () => {
      expect(detectGpu()?.tier).toBe('unknown')
    })
  })

  test('no WebGL, no canvas, or a throwing context', () => {
    withGlobals({ document: fakeDocument(null) }, () => {
      expect(detectGpu()).toBeNull()
    })
    resetGpuCache()
    withGlobals({ document: undefined, OffscreenCanvas: undefined }, () => {
      expect(detectGpu()).toBeNull()
    })
    resetGpuCache()
    withGlobals(
      {
        document: {
          createElement: () => ({
            getContext: () => {
              throw new Error('blocked')
            }
          })
        }
      },
      () => {
        expect(detectGpu()).toBeNull()
      }
    )
  })

  test('uses OffscreenCanvas in a worker', () => {
    const doc = fakeDocument({ renderer: 'Mali-T720' })
    const createElement = doc.createElement as () => unknown
    withGlobals(
      {
        document: undefined,
        OffscreenCanvas: function OffscreenCanvas () {
          return createElement()
        }
      },
      () => {
        expect(detectGpu()?.tier).toBe('low-end')
      }
    )
  })

  test('is cached', () => {
    const calls: string[] = []
    withGlobals(
      { document: fakeDocument({ renderer: 'Mali-G57' }, calls) },
      () => {
        detectGpu()
        detectGpu()
      }
    )
    expect(calls.filter((c) => c === 'lost')).toHaveLength(1)
  })
})

describe('deviceTypeCapture with includeGpu', () => {
  afterEach(() => resetGpuCache())

  test('adds gpu only when asked, and feeds the hints', () => {
    withGlobals(
      {
        window: {},
        document: fakeDocument({ renderer: 'Mali-400 MP' }),
        navigator: highEndChrome
      },
      () => {
        expect(deviceTypeCapture().gpu).toBeUndefined()
        const result = deviceTypeCapture({ includeGpu: true })
        expect(result.gpu?.tier).toBe('low-end')
        expect(result.hints.animations).toBe('reduced')
        expect(result.tier).toBe('high-end')
      }
    )
  })

  test('never on a server', () => {
    expect(deviceTypeCapture({ includeGpu: true }).gpu).toBeUndefined()
  })
})
