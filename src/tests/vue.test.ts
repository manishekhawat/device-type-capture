import { describe, expect, test } from '@jest/globals'
import { effectScope } from 'vue'
import { useDeviceTier } from '../vue.js'
import { FakeConnection, highEndChrome, withGlobals } from './fixtures.js'

describe('useDeviceTier (Vue)', () => {
  test('follows network changes and stops with its effect scope', () => {
    const connection = new FakeConnection()
    withGlobals({ window: {}, document: {} }, () => {
      const scope = effectScope()
      const device = scope.run(() =>
        useDeviceTier({ navigator: { ...highEndChrome, connection } })
      )
      expect(device?.value.tier).toBe('high-end')
      connection.change('2g', 1800)
      expect(device?.value.tier).toBe('low-end')
      scope.stop()
      expect(connection.listenerCount).toBe(0)
    })
  })

  test('on a server it returns the server result and does not listen', () => {
    const connection = new FakeConnection()
    const device = useDeviceTier({
      navigator: { ...highEndChrome, connection },
      unknownAs: 'mid-range'
    })
    expect(device.value.tier).toBe('mid-range')
    expect(device.value.runtime).toBe('server')
    expect(connection.listenerCount).toBe(0)
  })
})
