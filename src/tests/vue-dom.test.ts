/**
 * @jest-environment jsdom
 */
import { describe, expect, test } from '@jest/globals'
import { createSSRApp, defineComponent, h, nextTick } from 'vue'
import { useDeviceTier } from '../vue.js'
import { highEndChrome } from './fixtures.js'

describe('useDeviceTier (Vue) with server rendering', () => {
  test('hydrates the server markup, then shows the client result', async () => {
    const Tier = defineComponent({
      setup () {
        const device = useDeviceTier({ ssr: true, navigator: highEndChrome })
        return () => h('span', `${device.value.tier}/${device.value.runtime}`)
      }
    })
    const el = document.createElement('div')
    el.innerHTML = '<span>unknown/server</span>'
    document.body.appendChild(el)

    const warnings: string[] = []
    const app = createSSRApp(Tier)
    app.config.warnHandler = (message) => {
      warnings.push(message)
    }
    app.mount(el)
    await nextTick()

    expect(warnings).toEqual([])
    expect(el.textContent).toBe('high-end/browser')
    app.unmount()
  })
})
