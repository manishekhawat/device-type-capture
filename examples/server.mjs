// Node server: classify each request from Client Hints, then render
// accordingly. Run with `node examples/server.mjs` after `npm run build`.
import { createServer } from 'node:http'
import {
  ACCEPT_CH,
  deviceTypeCaptureFromHeaders
} from '@techbana/device-type-capture'

createServer((req, res) => {
  const { tier, networkTier } = deviceTypeCaptureFromHeaders(req.headers)
  // Ask Chromium browsers to send memory and network hints from now on.
  res.setHeader('Accept-CH', ACCEPT_CH)
  res.setHeader('Vary', ACCEPT_CH)
  res.setHeader('content-type', 'text/plain')
  res.end(`tier=${tier} network=${networkTier}\n`)
}).listen(3000)
