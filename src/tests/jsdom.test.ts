/**
 * @jest-environment jsdom
 */
import { describe, expect, test } from '@jest/globals'
import { detectRuntime, deviceTypeCapture } from '../index.js'

describe('in a DOM environment', () => {
  test('detects the browser runtime and reads the real globals', () => {
    expect(detectRuntime()).toBe('browser')
    const result = deviceTypeCapture({ includeClientInfo: true })
    expect(result.runtime).toBe('browser')
    // jsdom has hardwareConcurrency but no deviceMemory or connection,
    // like Safari and Firefox.
    expect(result.tierDetails.ram).toBeNull()
    expect(result.tierDetails.connection).toBeNull()
    expect(result.clientInfo?.userAgent).toContain('jsdom')
  })
})
