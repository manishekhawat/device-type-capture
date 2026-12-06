// Browser: decide which experience to load.
import {
  deviceTypeCapture,
  onNetworkChange
} from '@techbana/device-type-capture'

const result = deviceTypeCapture({ unknownAs: 'mid-range' })
console.log(result)

if (result.tier === 'low-end') {
  document.documentElement.classList.add('lite')
}

// Keep reacting while the user's network changes (Chromium only).
const stop = onNetworkChange(({ tier }) => {
  document.documentElement.classList.toggle('lite', tier === 'low-end')
})
window.addEventListener('pagehide', stop)
