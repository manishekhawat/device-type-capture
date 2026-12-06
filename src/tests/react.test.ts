import { describe, expect, test } from '@jest/globals'
import { createElement } from 'react'
import { renderToString } from 'react-dom/server'
import { deviceTypeCaptureFromHeaders } from '../index.js'
import { createDeviceTierStore, useDeviceTier } from '../react.js'
import type { UseDeviceTierOptions } from '../react.js'
import { FakeConnection, highEndChrome } from './fixtures.js'

const Tier = (props: { options: UseDeviceTierOptions }): unknown => {
  const result = useDeviceTier(props.options)
  return createElement('span', null, `${result.tier}/${result.runtime}`)
}

describe('useDeviceTier on the server', () => {
  test('renders an all-unknown result by default', () => {
    expect(renderToString(createElement(Tier, { options: {} }))).toBe(
      '<span>unknown/server</span>'
    )
  })

  test('renders the result passed from the request', () => {
    const serverResult = deviceTypeCaptureFromHeaders({
      'device-memory': '8',
      ect: '4g'
    })
    expect(
      renderToString(createElement(Tier, { options: { serverResult } }))
    ).toBe('<span>high-end/server</span>')
  })

  test('applies unknownAs to the default server result', () => {
    expect(
      renderToString(
        createElement(Tier, { options: { unknownAs: 'mid-range' } })
      )
    ).toBe('<span>mid-range/server</span>')
  })
})

describe('createDeviceTierStore', () => {
  test('caches snapshots and updates them on network changes', () => {
    const connection = new FakeConnection()
    const store = createDeviceTierStore({
      navigator: { ...highEndChrome, connection }
    })
    const first = store.getSnapshot()
    expect(store.getSnapshot()).toBe(first)
    expect(first.tier).toBe('high-end')

    let notified = 0
    const unsubscribe = store.subscribe(() => {
      notified += 1
    })
    connection.change('2g', 1800)
    expect(notified).toBe(1)
    expect(store.getSnapshot().tier).toBe('low-end')

    unsubscribe()
    expect(connection.listenerCount).toBe(0)
  })

  test('the server snapshot is stable', () => {
    const store = createDeviceTierStore()
    expect(store.getServerSnapshot()).toBe(store.getServerSnapshot())
    expect(store.getServerSnapshot().tier).toBe('unknown')
  })
})
