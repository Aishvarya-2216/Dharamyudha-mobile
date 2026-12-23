import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { chromium } from 'playwright-core'

const [origin = 'http://127.0.0.1:4178', output = '/tmp/imported-clips'] = process.argv.slice(2)
await mkdir(output, { recursive: true })
const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: [
  '--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
] })
const page = await browser.newPage({ viewport: { width: 1120, height: 670 } })
const issues = []
page.on('pageerror', e => issues.push(e.message))
page.on('console', e => { if (e.type() === 'error') issues.push(e.text()) })
try {
  await page.goto(origin)
  await page.locator('#viewer-status').waitFor({ state: 'hidden', timeout: 90000 })
  await page.evaluate(() => {
    const stream = document.querySelector('#rama-view').captureStream(24)
    const recorder = new MediaRecorder(stream, { mimeType: 'video/webm;codecs=vp8' })
    const chunks = []
    window.clipRecording = new Promise(resolve => {
      recorder.ondataavailable = event => chunks.push(event.data)
      recorder.onstop = () => {
        stream.getTracks().forEach(track => track.stop())
        const reader = new FileReader()
        reader.onload = () => resolve(reader.result)
        reader.readAsDataURL(new Blob(chunks, { type: recorder.mimeType }))
      }
    })
    window.stopClipRecording = () => recorder.stop()
    recorder.start()
  })
  for (const [clip, label] of [['Body Hit', 'body-hit'], ['Head Hit', 'head-hit'], ['Block Impact', 'block'], ['Victory Salute', 'victory'], ['Recovery', 'recovery']]) {
    await page.locator(`[data-animation="${clip}"]`).click()
    await page.waitForTimeout(700)
    await page.screenshot({ path: join(output, label + '.png'), scale: 'css', timeout: 45000 })
  }
  const recording = await page.evaluate(() => {
    window.stopClipRecording()
    return window.clipRecording
  })
  await writeFile(join(output, 'imported-clips.webm'), Buffer.from(recording.split(',')[1], 'base64'))
  assert.deepEqual(issues, [])
  await writeFile(join(output, 'clip-results.json'), JSON.stringify({ passed: true, clips: 5, issues }, null, 2))
} finally {
  await browser.close()
}
