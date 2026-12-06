import { describe, expect, test } from '@jest/globals'
import {
  DEFAULT_VIDEO_QUERY,
  deviceTypeCapture,
  deviceTypeCaptureAsync,
  gpuFromDetectGpu,
  queryVideoCapabilities
} from '../index.js'
import type {
  MediaCapabilitiesInfoLike,
  MediaCapabilitiesLike,
  MediaDecodingConfigurationLike
} from '../index.js'
import { highEndChrome } from './fixtures.js'

const mediaCapabilities = (
  info: MediaCapabilitiesInfoLike,
  seen: MediaDecodingConfigurationLike[] = []
): MediaCapabilitiesLike => ({
  decodingInfo: async (configuration) => {
    seen.push(configuration)
    return info
  }
})

describe('queryVideoCapabilities', () => {
  test('asks about the default video and reports the answer', async () => {
    const seen: MediaDecodingConfigurationLike[] = []
    const result = await queryVideoCapabilities(
      mediaCapabilities(
        { supported: true, smooth: true, powerEfficient: false },
        seen
      )
    )
    expect(result).toEqual({
      supported: true,
      smooth: true,
      powerEfficient: false
    })
    expect(seen).toEqual([{ type: 'file', video: { ...DEFAULT_VIDEO_QUERY } }])
  })

  test('unsupported video is never smooth', async () => {
    const result = await queryVideoCapabilities(
      mediaCapabilities({ supported: false, smooth: true, powerEfficient: true })
    )
    expect(result.smooth).toBe(false)
  })

  test('missing API or a failing call gives nulls', async () => {
    const unknown = { supported: null, smooth: null, powerEfficient: null }
    expect(await queryVideoCapabilities(undefined)).toEqual(unknown)
    const failing: MediaCapabilitiesLike = {
      decodingInfo: async () => {
        throw new TypeError('bad configuration')
      }
    }
    expect(await queryVideoCapabilities(failing)).toEqual(unknown)
  })
})

describe('deviceTypeCaptureAsync', () => {
  test('a video that will stutter is not autoplayed', async () => {
    const navigator = {
      ...highEndChrome,
      mediaCapabilities: mediaCapabilities({
        supported: true,
        smooth: false,
        powerEfficient: false
      })
    }
    expect(deviceTypeCapture({ navigator }).hints.autoplayVideo).toBe(true)
    const result = await deviceTypeCaptureAsync({ navigator })
    expect(result.video?.smooth).toBe(false)
    expect(result.hints.autoplayVideo).toBe(false)
    expect(result.tier).toBe('high-end')
  })

  test('a smooth video keeps autoplay, and a custom query is used', async () => {
    const seen: MediaDecodingConfigurationLike[] = []
    const navigator = {
      ...highEndChrome,
      mediaCapabilities: mediaCapabilities(
        { supported: true, smooth: true, powerEfficient: true },
        seen
      )
    }
    const query = {
      contentType: 'video/webm; codecs="vp09.00.10.08"',
      width: 1280,
      height: 720,
      bitrate: 2_000_000,
      framerate: 30
    }
    const result = await deviceTypeCaptureAsync({ navigator, video: query })
    expect(result.hints.autoplayVideo).toBe(true)
    expect(seen[0]?.video).toEqual(query)
  })

  test('video: false skips the check', async () => {
    const result = await deviceTypeCaptureAsync({
      navigator: highEndChrome,
      video: false
    })
    expect(result.video).toBeUndefined()
  })

  test('on a server the video capabilities are unknown', async () => {
    const result = await deviceTypeCaptureAsync()
    expect(result.video).toEqual({
      supported: null,
      smooth: null,
      powerEfficient: null
    })
    expect(result.hints.autoplayVideo).toBe(false)
  })
})

describe('gpuFromDetectGpu', () => {
  test('maps detect-gpu tiers', () => {
    expect(
      gpuFromDetectGpu({
        tier: 3,
        type: 'BENCHMARK',
        gpu: 'apple m2',
        fps: 120
      })
    ).toEqual({ renderer: 'apple m2', vendor: null, tier: 'high-end', fps: 120 })
    expect(gpuFromDetectGpu({ tier: 2, type: 'BENCHMARK' }).tier).toBe(
      'mid-range'
    )
    expect(gpuFromDetectGpu({ tier: 1, type: 'FALLBACK' }).tier).toBe(
      'low-end'
    )
    expect(gpuFromDetectGpu({ tier: 0, type: 'WEBGL_UNSUPPORTED' }).tier).toBe(
      'low-end'
    )
    expect(gpuFromDetectGpu({ tier: 0, type: 'BLOCKLISTED' }).tier).toBe(
      'low-end'
    )
  })

  test('results detect-gpu could not benchmark are unknown', () => {
    expect(gpuFromDetectGpu({ tier: 1, type: 'SSR' }).tier).toBe('unknown')
    expect(
      gpuFromDetectGpu({ tier: 1, type: 'BENCHMARK_FETCH_FAILED' }).tier
    ).toBe('unknown')
    expect(gpuFromDetectGpu({ tier: 7, type: 'BENCHMARK' }).tier).toBe(
      'unknown'
    )
  })

  test('feeds deviceTypeCapture through the gpu option', () => {
    const gpu = gpuFromDetectGpu({ tier: 0, type: 'BENCHMARK', fps: 9 })
    const result = deviceTypeCapture({ navigator: highEndChrome, gpu })
    expect(result.gpu).toEqual(gpu)
    expect(result.hints.animations).toBe('reduced')
  })
})
