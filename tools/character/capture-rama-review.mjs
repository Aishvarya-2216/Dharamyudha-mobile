import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { chromium } from 'playwright-core'

const [url, output] = process.argv.slice(2)
if (!url || !output) throw new Error('Usage: capture-rama-review.mjs VIEWER_URL OUTPUT_DIRECTORY')
await mkdir(output, { recursive: true })
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH ?? '/usr/bin/chromium',
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage({ viewport: { width: 1120, height: 670 } })
  const failures = []
  page.on('pageerror', error => failures.push(error.message))
  page.on('console', message => { if (message.type() === 'error') failures.push(message.text()) })
  await page.goto(url)
  await page.locator('#viewer-status').waitFor({ state: 'hidden', timeout: 90000 })
  const frame = () => page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
  const shot = async (selector, label) => {
    await page.locator(selector).click()
    await frame()
    await page.screenshot({ path: join(output, label + '.png'), timeout: 45000 })
  }
  for (const view of ['front', 'side', 'rear', 'face']) await shot(`[data-view="${view}"]`, view)
  await shot('[data-animation="Idle"]', 'stance')
  await shot('[data-view="weapon"]', 'bow')
  await page.locator('[data-view="front"]').click()
  await page.evaluate(() => {
    const stream = document.querySelector('canvas').captureStream(20)
    const capture = new MediaRecorder(stream, { mimeType: 'video/webm;codecs=vp8' })
    const chunks = []
    window.ramaCapture = new Promise(resolve => {
      capture.ondataavailable = event => chunks.push(event.data)
      capture.onstop = () => {
        stream.getTracks().forEach(track => track.stop())
        const reader = new FileReader()
        reader.onload = () => resolve(reader.result)
        reader.readAsDataURL(new Blob(chunks, { type: 'video/webm' }))
      }
    })
    window.stopRamaCapture = () => capture.stop()
    capture.start()
  })
  await page.locator('[data-animation="Idle"]').click()
  await page.waitForTimeout(1300)
  await page.locator('[data-animation="Attack"]').click()
  await page.waitForTimeout(1700)
  await page.locator('[data-animation="Draw"]').click()
  await page.waitForTimeout(2200)
  const recording = await page.evaluate(() => {
    window.stopRamaCapture()
    return window.ramaCapture
  })
  await writeFile(join(output, 'rama-motion.webm'), Buffer.from(recording.split(',')[1], 'base64'))
  if (failures.length) throw new Error(failures.join('\n'))
} finally {
  await browser.close()
}
