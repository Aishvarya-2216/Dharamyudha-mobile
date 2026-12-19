import { mkdir } from 'node:fs/promises'
import { resolve } from 'node:path'
import { chromium } from 'playwright-core'

const [viewer, output] = process.argv.slice(2)
if (!viewer || !output) throw new Error('Usage: node tools/character/capture.mjs <viewer URL> <output dir>')
const executablePath = process.env.CHROMIUM_PATH ?? '/usr/bin/chromium'
const browser = await chromium.launch({
  executablePath,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage({ viewport: { width: 1170, height: 670 }, deviceScaleFactor: 1 })
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()) })
  page.on('response', response => {
    if (response.status() >= 400 && /\.(glb|hdr)(\?|$)/.test(response.url())) {
      errors.push(`${response.status()} ${response.url()}`)
    }
  })
  await page.goto(viewer)
  const status = page.locator('#viewer-status')
  await page.waitForFunction(() => {
    const element = document.querySelector('#viewer-status')
    return element.hidden || element.dataset.error === 'true'
  }, null, { timeout: 90000 })
  if (await status.getAttribute('data-error')) throw new Error(errors.join('\n') || await status.textContent())
  await mkdir(output, { recursive: true })
  for (const [view, label] of [['front', 'front'], ['side', 'side'], ['rear', 'rear'], ['face', 'face']]) {
    await page.locator(`[data-view="${view}"]`).click()
    if (await page.locator(`[data-view="${view}"]`).getAttribute('aria-pressed') !== 'true') {
      throw new Error(`The ${view} camera did not activate.`)
    }
    await page.evaluate(() => new Promise(resolveFrame => requestAnimationFrame(() => requestAnimationFrame(resolveFrame))))
    await page.screenshot({ path: resolve(output, `${label}.png`) })
  }
  if (errors.length) throw new Error(errors.join('\n'))
} finally {
  await browser.close()
}
