// Runs the built ES module in real Chromium, Firefox and WebKit (in a page
// and in a web worker) to check what each engine actually exposes.
// Usage: npm run build && npm run test:browser
// Limit engines with BROWSERS=chromium,firefox (default: all three).
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { join, normalize } from 'node:path'
import { after, before, describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { chromium, firefox, webkit } from 'playwright'

const root = join(import.meta.dirname ?? new URL('.', import.meta.url).pathname, '..', '..')
const engines = { chromium, firefox, webkit }
const wanted = (process.env.BROWSERS ?? 'chromium,firefox,webkit').split(',')

const page = `<!doctype html><script type="module">
import * as dtc from '/lib/esm/index.js'
window.dtc = dtc
window.capture = (options) => dtc.deviceTypeCapture(options)
window.captureAsync = (options) => dtc.deviceTypeCaptureAsync(options)
window.fromWorker = new Promise((resolve) => {
  const worker = new Worker('/worker.js', { type: 'module' })
  worker.onmessage = (event) => resolve(event.data)
})
window.ready = true
</script>`

const worker = `import { deviceTypeCapture } from '/lib/esm/index.js'
postMessage(deviceTypeCapture({ includeClientInfo: true, includeGpu: true }))`

let server
let origin

before(async () => {
  server = createServer(async (req, res) => {
    const path = new URL(req.url, 'http://x').pathname
    if (path === '/') {
      res.setHeader('content-type', 'text/html')
      return res.end(page)
    }
    if (path === '/worker.js') {
      res.setHeader('content-type', 'text/javascript')
      return res.end(worker)
    }
    const file = normalize(join(root, path))
    if (!file.startsWith(join(root, 'lib'))) {
      res.statusCode = 404
      return res.end()
    }
    try {
      res.setHeader('content-type', 'text/javascript')
      res.end(await readFile(file))
    } catch {
      res.statusCode = 404
      res.end()
    }
  })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  origin = `http://127.0.0.1:${server.address().port}/`
})

after(() => server?.close())

const expectedBrowser = { chromium: 'Chromium', firefox: 'Firefox', webkit: 'Safari' }

for (const name of wanted) {
  describe(name, () => {
    let browser
    let tab

    before(async () => {
      browser = await engines[name].launch()
      tab = await browser.newPage()
      await tab.goto(origin)
      await tab.waitForFunction(() => window.ready === true)
    })

    after(() => browser?.close())

    test('page: runtime, signals and client info', async () => {
      const result = await tab.evaluate(() =>
        window.capture({ includeClientInfo: true, includeGpu: true })
      )
      assert.equal(result.runtime, 'browser')
      assert.ok(result.tierDetails.cpu > 0, 'cores are exposed everywhere')
      assert.equal(result.clientInfo.browserName, expectedBrowser[name])
      if (name === 'chromium') {
        assert.ok(result.tierDetails.ram > 0, 'Chromium exposes memory')
        assert.notEqual(result.tierDetails.connection, null)
        assert.notEqual(result.networkTier, 'unknown')
      } else {
        assert.equal(result.tierDetails.ram, null)
        assert.equal(result.tierDetails.connection, null)
        assert.equal(result.networkTier, 'unknown')
        if (result.tierDetails.cpu > 2) {
          // The fix for v2's silent "mid-range" on Firefox and Safari.
          assert.equal(result.deviceTier, 'unknown')
          assert.equal(result.confidence, 'low')
        }
      }
      // No engine ships prefers-reduced-data yet.
      assert.equal(result.preferences.reducedData, null)
      assert.ok(result.gpu === undefined || typeof result.gpu.tier === 'string')
    })

    test('page: reduced motion is read and drives the hints', async () => {
      await tab.emulateMedia({ reducedMotion: 'reduce' })
      const reduced = await tab.evaluate(() => window.capture())
      assert.equal(reduced.preferences.reducedMotion, true)
      assert.equal(reduced.hints.animations, 'none')
      await tab.emulateMedia({ reducedMotion: 'no-preference' })
      const normal = await tab.evaluate(() => window.capture())
      assert.equal(normal.preferences.reducedMotion, false)
    })

    test('page: Media Capabilities answers for a common video', async () => {
      const result = await tab.evaluate(() =>
        window.captureAsync({
          video: {
            contentType: 'video/webm; codecs="vp8"',
            width: 640,
            height: 360,
            bitrate: 500000,
            framerate: 30
          }
        })
      )
      for (const field of ['supported', 'smooth', 'powerEfficient']) {
        assert.equal(typeof result.video[field], 'boolean', field)
      }
      assert.equal(typeof result.hints.autoplayVideo, 'boolean')
    })

    test('page: the inline script agrees with the library', async () => {
      const { fromScript, fromLibrary } = await tab.evaluate(() => {
        const el = document.documentElement
        for (const name of [...el.getAttributeNames()]) {
          if (name.startsWith('data-device-')) el.removeAttribute(name)
        }
        // eslint-disable-next-line no-new-func
        new Function(window.dtc.getInlineScript())()
        const read = () =>
          Object.fromEntries(
            el.getAttributeNames()
              .filter((n) => n.startsWith('data-device-'))
              .map((n) => [n, el.getAttribute(n)])
          )
        const fromScript = read()
        window.dtc.applyToDocument(window.dtc.deviceTypeCapture())
        return { fromScript, fromLibrary: read() }
      })
      assert.ok(Object.keys(fromScript).length >= 5)
      assert.deepEqual(fromScript, fromLibrary)
    })

    test('page: performance monitor sees a blocked main thread', async () => {
      const result = await tab.evaluate(async () => {
        const monitor = window.dtc.createPerformanceMonitor({
          buffered: false,
          minObservationMs: 0
        })
        await new Promise((resolve) => setTimeout(resolve, 50))
        // Block the main thread for 400 ms in a later task, as a slow page would.
        setTimeout(() => {
          const end = performance.now() + 400
          while (performance.now() < end) {
            // busy
          }
        }, 0)
        await new Promise((resolve) => setTimeout(resolve, 700))
        const observed = monitor.get()
        monitor.stop()
        return observed
      })
      if (name === 'chromium') {
        assert.equal(result.supported, true)
        assert.ok(result.longFrames >= 1, 'long frame recorded')
        assert.ok(result.blockingRatio > 0.1, `ratio ${result.blockingRatio}`)
        assert.equal(result.tier, 'low-end')
      } else {
        assert.equal(result.supported, false)
        assert.equal(result.tier, 'unknown')
      }
    })

    test('web worker: reads the user device, no screen or media queries', async () => {
      const result = await tab.evaluate(() => window.fromWorker)
      assert.equal(result.runtime, 'worker')
      assert.ok(result.tierDetails.cpu > 0)
      assert.equal(result.clientInfo.screenWidth, null)
      assert.equal(result.preferences.reducedMotion, null)
    })

    if (name === 'chromium') {
      test('network throttling fires onNetworkChange', async () => {
        await tab.evaluate(async () => {
          const { onNetworkChange } = await import('/lib/esm/index.js')
          window.changes = []
          onNetworkChange((r) => window.changes.push(r.networkTier))
        })
        const cdp = await tab.context().newCDPSession(tab)
        await cdp.send('Network.enable')
        await cdp.send('Network.emulateNetworkConditions', {
          offline: false,
          latency: 2000,
          downloadThroughput: (50 * 1024) / 8,
          uploadThroughput: (20 * 1024) / 8
        })
        await tab.waitForFunction(() => window.changes.length > 0)
        assert.equal(await tab.evaluate(() => window.changes.at(-1)), 'low-end')
      })
    }
  })
}
