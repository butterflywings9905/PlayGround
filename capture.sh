#!/usr/bin/env bash
set -euo pipefail

PROJECT_ROOT="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
export CAPTURE_PROJECT_ROOT="$PROJECT_ROOT"

if [[ -z "${CAPTURE_URL:-}" || -z "${CAPTURE_DIR:-}" ]]; then
  echo "capture.sh: CAPTURE_URL and CAPTURE_DIR must be set." >&2
  exit 1
fi

/usr/bin/time -p node --input-type=module <<'NODE'
import { createRequire } from 'node:module'
import { readFileSync, mkdirSync, rmSync } from 'node:fs'
import { join, resolve, sep } from 'node:path'

const started = Date.now()
const logTiming = (label, ms) => console.log(`[timing] ${label}: ${ms} ms`)
async function timed(label, fn) {
  const at = Date.now()
  try { return await fn() }
  finally { logTiming(label, Date.now() - at) }
}
function fail(message, exitCode = 1, cause) {
  const error = new Error(message)
  error.exitCode = exitCode
  if (cause) error.cause = cause
  throw error
}
const transient = (message, cause) => fail(message, 75, cause)

const captureUrl = (process.env.CAPTURE_URL || '').trim()
const captureDir = (process.env.CAPTURE_DIR || '').trim()
const projectRoot = resolve(process.env.CAPTURE_PROJECT_ROOT || process.cwd())
if (!captureUrl || !captureDir) fail('CAPTURE_URL and CAPTURE_DIR must be set.')
let parsedUrl
try { parsedUrl = new URL(captureUrl) } catch { fail(`CAPTURE_URL is not a valid URL: ${captureUrl}`) }
if (!/^https?:$/.test(parsedUrl.protocol)) fail(`CAPTURE_URL must use http or https: ${captureUrl}`)

const outputDir = resolve(captureDir)
if (outputDir === projectRoot || outputDir.startsWith(projectRoot + sep)) {
  fail('CAPTURE_DIR must be outside the project source directory.')
}

const runtimeDir = join(process.env.HOME || '', '.local/share/omgithub-playwright')
let chromium
let config
try {
  const require = createRequire(join(runtimeDir, 'package.json'))
  ;({ chromium } = require('playwright'))
  config = JSON.parse(readFileSync(join(runtimeDir, process.platform === 'darwin' ? 'metal.json' : 'linux.json'), 'utf8'))
  if (process.platform === 'linux' && !process.env.DISPLAY) {
    process.env.DISPLAY = ':' + readFileSync(join(runtimeDir, 'display'), 'utf8').trim()
  }
} catch (error) {
  fail(`Browser runtime unavailable: ${error.message}`, 75, error)
}

await timed('prepare capture directory', async () => {
  mkdirSync(outputDir, { recursive: true })
  for (const name of ['final-desktop.png', 'final-mobile.png']) {
    rmSync(join(outputDir, name), { force: true })
  }
})

const linuxArgs = [
  '--use-angle=swiftshader',
  '--enable-unsafe-swiftshader',
  '--ignore-gpu-blocklist',
  '--disable-gpu-compositing',
  '--disable-gpu-rasterization',
  '--enable-unsafe-webgpu',
]
const launchOptions = config?.browser?.launchOptions || {}
let browser
let exitCode = 0
try {
  const options = process.platform === 'linux' ? { ...launchOptions, args: linuxArgs } : launchOptions
  try {
    browser = await timed('launch browser', () => chromium.launch({ ...options, timeout: 30000 }))
  } catch (error) {
    transient(`Could not launch browser: ${error.message}`, error)
  }

  const views = [
    { name: 'desktop', width: 1440, height: 900, mobile: false },
    { name: 'mobile', width: 390, height: 844, mobile: true },
  ]
  for (const view of views) {
    const viewStarted = Date.now()
    let context
    try {
      try {
        context = await browser.newContext({
          viewport: { width: view.width, height: view.height },
          screen: { width: view.width, height: view.height },
          deviceScaleFactor: 1,
          isMobile: view.mobile,
          hasTouch: view.mobile,
          locale: 'en-US',
        })
      } catch (error) {
        transient(`Could not create ${view.name} browser context: ${error.message}`, error)
      }
      let page
      try {
        page = await context.newPage()
      } catch (error) {
        transient(`Could not open ${view.name} page: ${error.message}`, error)
      }
      page.setDefaultTimeout(45000)
      page.setDefaultNavigationTimeout(60000)

      const pageErrors = []
      const badResources = []
      page.on('pageerror', error => pageErrors.push(error?.message || String(error)))
      page.on('response', response => {
        const status = response.status()
        if (status < 400) return
        let resource
        try { resource = new URL(response.url()) } catch { return }
        if (resource.origin !== parsedUrl.origin || resource.pathname.startsWith('/api/')) return
        badResources.push({ url: response.url(), status })
      })
      page.on('requestfailed', request => {
        const resourceType = request.resourceType()
        if (!['document', 'stylesheet', 'script', 'image', 'font'].includes(resourceType)) return
        let resource
        try { resource = new URL(request.url()) } catch { return }
        if (resource.origin !== parsedUrl.origin || resource.pathname.startsWith('/api/')) return
        const reason = request.failure()?.errorText || 'request failed'
        if (/ERR_ABORTED/.test(reason)) return
        badResources.push({ url: request.url(), error: reason })
      })

      let response
      try {
        response = await timed(`navigate ${view.name}`, () => page.goto(captureUrl, { waitUntil: 'load', timeout: 60000 }))
      } catch (error) {
        const message = error?.message || String(error)
        if (error?.name === 'TimeoutError' || /net::ERR_|Target (?:closed|crashed)|Browser has been closed/i.test(message)) {
          transient(`Navigation failed for ${view.name}: ${message}`, error)
        }
        throw error
      }
      if (!response) transient(`No HTTP response while loading ${view.name}`)
      if (!response.ok()) {
        const status = response.status()
        const code = [408, 425, 429, 500, 502, 503, 504].includes(status) ? 75 : 1
        fail(`HTTP ${status} loading ${captureUrl} for ${view.name}`, code)
      }

      try {
        await timed(`wait for rendered content (${view.name})`, () => page.waitForFunction(() => {
          const app = document.querySelector('#app')
          if (!app || !app.getClientRects().length) return false
          if (document.fonts?.status && document.fonts.status !== 'loaded') return false
          const slots = document.querySelectorAll('#cabinetGrid .cab-slot')
          const filled = document.querySelectorAll('#cabinetGrid .cab-slot.filled')
          const text = (app.innerText || '').trim()
          return slots.length >= 12 && filled.length >= 1 && text.length > 80
        }, null, { timeout: 45000 }))
      } catch (error) {
        if (!browser.isConnected()) transient(`Browser disconnected while rendering ${view.name}`, error)
        fail(`Rendered content did not appear for ${view.name}: ${error.message}`, 1, error)
      }

      await timed(`wait for images (${view.name})`, () => Promise.race([
        page.evaluate(async () => {
          const images = Array.from(document.images)
          await Promise.all(images.map(image => {
            if (image.complete && image.naturalWidth > 0) return Promise.resolve()
            return new Promise(done => {
              image.addEventListener('load', done, { once: true })
              image.addEventListener('error', done, { once: true })
              setTimeout(done, 8000)
            })
          }))
        }),
        new Promise(done => setTimeout(done, 10000)),
      ]))

      // Let the entry animation and any welcome toast settle before taking the final frame.
      await page.waitForTimeout(1000)
      await page.waitForFunction(
        () => (document.querySelector('#toasts')?.children.length || 0) === 0,
        null,
        { timeout: 6500 },
      ).catch(() => {})
      await page.waitForTimeout(250)

      if (pageErrors.length) fail(`JavaScript error while rendering ${view.name}: ${pageErrors[0]}`, 1)
      if (badResources.length) {
        const failure = badResources[0]
        const status = failure.status
        const code = typeof status === 'number'
          ? ([408, 425, 429, 500, 502, 503, 504].includes(status) ? 75 : 1)
          : 75
        fail(`Failed to load ${view.name} resource ${failure.url}: ${status ? `HTTP ${status}` : failure.error}`, code)
      }

      const metrics = await page.evaluate(() => {
        const app = document.querySelector('#app')
        const rect = app?.getBoundingClientRect()
        const style = app ? getComputedStyle(app) : null
        const slots = document.querySelectorAll('#cabinetGrid .cab-slot').length
        const filled = document.querySelectorAll('#cabinetGrid .cab-slot.filled').length
        const jarName = document.querySelector('#jarName')?.textContent?.trim() || ''
        const ok = Boolean(
          rect && rect.width > 250 && rect.height > 250 &&
          style && style.display !== 'none' && style.visibility === 'visible' && Number(style.opacity) > 0.9 &&
          slots === 12 && filled >= 1 && jarName
        )
        return {
          ok,
          width: rect?.width || 0,
          height: rect?.height || 0,
          slots,
          filled,
          jarName,
          viewport: { width: innerWidth, height: innerHeight },
        }
      })
      if (!metrics.ok) fail(`Rendering verification failed for ${view.name}: ${JSON.stringify(metrics)}`, 1)
      if (metrics.viewport.width !== view.width || metrics.viewport.height !== view.height) {
        fail(`Viewport mismatch for ${view.name}: expected ${view.width}x${view.height}, got ${metrics.viewport.width}x${metrics.viewport.height}`, 1)
      }

      const file = join(outputDir, `final-${view.name}.png`)
      try {
        await timed(`screenshot ${view.name}`, () => page.screenshot({
          path: file,
          type: 'png',
          fullPage: false,
          caret: 'hide',
          timeout: 45000,
        }))
      } catch (error) {
        const message = error?.message || String(error)
        if (error?.name === 'TimeoutError' || !browser.isConnected() || /Target (?:closed|crashed)|Browser has been closed/i.test(message)) {
          transient(`Screenshot failed for ${view.name}: ${message}`, error)
        }
        throw error
      }

      let buffer
      try {
        buffer = readFileSync(file)
      } catch (error) {
        fail(`Screenshot was not written for ${view.name}: ${error.message}`, 1, error)
      }
      const signature = buffer.subarray(0, 8).toString('hex')
      if (signature !== '89504e470d0a1a0a' || buffer.length < 10000) {
        fail(`Screenshot is empty or not a PNG for ${view.name} (${buffer.length} bytes)`, 1)
      }
      const pngWidth = buffer.readUInt32BE(16)
      const pngHeight = buffer.readUInt32BE(20)
      if (pngWidth !== view.width || pngHeight !== view.height) {
        fail(`Screenshot dimensions for ${view.name} are ${pngWidth}x${pngHeight}, expected ${view.width}x${view.height}`, 1)
      }
      console.log(`Captured ${view.name}: ${file} (${pngWidth}x${pngHeight}, ${buffer.length} bytes)`)
    } catch (error) {
      if (!error.exitCode) error.exitCode = 1
      throw error
    } finally {
      if (context) {
        await context.close().catch(error => console.error(`capture.sh: could not close ${view.name} context: ${error.message}`))
      }
      logTiming(`${view.name} view`, Date.now() - viewStarted)
    }
  }
} catch (error) {
  exitCode = error.exitCode || 1
  console.error(`capture.sh: ${error.message}`)
} finally {
  if (browser) {
    await timed('close browser', () => browser.close().catch(error => {
      console.error(`capture.sh: could not close browser: ${error.message}`)
    }))
  }
  logTiming('capture total', Date.now() - started)
  process.exitCode = exitCode
}
NODE
