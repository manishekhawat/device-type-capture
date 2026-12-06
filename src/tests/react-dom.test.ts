/**
 * @jest-environment jsdom
 */
import { afterEach, describe, expect, test } from '@jest/globals'
import { act, createElement } from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'
import { useDeviceTier } from '../react.js'
import type { UseDeviceTierOptions } from '../react.js'
import { FakeConnection, highEndChrome } from './fixtures.js'

const g = globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }
g.IS_REACT_ACT_ENVIRONMENT = true

const Tier = (props: { options: UseDeviceTierOptions }): unknown => {
  const result = useDeviceTier(props.options)
  return createElement('span', null, `${result.tier}/${result.runtime}`)
}

const containers: HTMLElement[] = []
const container = (html = ''): HTMLElement => {
  const el = document.createElement('div')
  el.innerHTML = html
  document.body.appendChild(el)
  containers.push(el)
  return el
}

afterEach(() => {
  containers.splice(0).forEach((el) => el.remove())
})

describe('useDeviceTier in the browser', () => {
  test('renders the client result and follows network changes', async () => {
    const connection = new FakeConnection()
    const options = { navigator: { ...highEndChrome, connection } }
    const el = container()
    const root = createRoot(el)
    await act(() => {
      root.render(createElement(Tier, { options }))
    })
    expect(el.textContent).toBe('high-end/browser')

    await act(() => {
      connection.change('2g', 1800)
    })
    expect(el.textContent).toBe('low-end/browser')

    await act(() => {
      root.unmount()
    })
    expect(connection.listenerCount).toBe(0)
  })

  test('hydrates server markup without a mismatch, then updates', async () => {
    const errors: unknown[] = []
    const options = { navigator: highEndChrome }
    const el = container('<span>unknown/server</span>')
    await act(() => {
      hydrateRoot(el, createElement(Tier, { options }), {
        onRecoverableError: (error) => errors.push(error)
      })
    })
    expect(errors).toHaveLength(0)
    expect(el.textContent).toBe('high-end/browser')
  })
})
