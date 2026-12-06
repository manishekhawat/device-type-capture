import { describe, expect, test } from '@jest/globals'
import { deviceTierStore } from '../svelte.js'
import { FakeConnection, highEndChrome, withGlobals } from './fixtures.js'

describe('deviceTierStore (Svelte)', () => {
  test('emits the current value, then network changes, until unsubscribed', () => {
    const connection = new FakeConnection()
    withGlobals({ window: {}, document: {} }, () => {
      const store = deviceTierStore({
        navigator: { ...highEndChrome, connection }
      })
      const seen: string[] = []
      const unsubscribe = store.subscribe((value) => seen.push(value.tier))
      expect(seen).toEqual(['high-end'])
      expect(connection.listenerCount).toBe(1)
      connection.change('2g', 1800)
      expect(seen).toEqual(['high-end', 'low-end'])
      unsubscribe()
      expect(connection.listenerCount).toBe(0)
    })
  })

  test('on a server it emits the server result once and does not listen', () => {
    const connection = new FakeConnection()
    const store = deviceTierStore({
      navigator: { ...highEndChrome, connection }
    })
    const seen: string[] = []
    const unsubscribe = store.subscribe((value) =>
      seen.push(`${value.tier}/${value.runtime}`)
    )
    expect(seen).toEqual(['unknown/server'])
    expect(connection.listenerCount).toBe(0)
    unsubscribe()
  })
})
