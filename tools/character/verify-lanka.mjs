import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { chromium } from 'playwright-core'

const [origin = 'http://127.0.0.1:4178', output = '/tmp/lanka-verification'] = process.argv.slice(2)
await mkdir(output, { recursive: true })
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH ?? '/usr/bin/chromium',
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
})
const context = await browser.newContext({ viewport: { width: 874, height: 402 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true })
const page = await context.newPage()
const issues = []
page.on('pageerror', error => issues.push(error.message))
page.on('response', response => {
  if (response.status() >= 400 && /\.(glb|webp|js)(\?|$)/.test(response.url())) {
    issues.push(`${response.status()} ${response.url()}`)
  }
})
await page.addInitScript(() => localStorage.setItem('dharmayudha.settings', JSON.stringify({
  resolution: .8, fps: true, sound: false,
})))
const results = { viewport: [874, 402], device: 'Linux Chromium, SwiftShader software WebGL 2', presets: [] }
const hud = page.locator('#hud')
const hp = page.locator('#enemy-health')
const actions = page.locator('#actions button')
const pause = page.locator('#pause-button')
const fps = page.locator('#fps')
const median = values => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)]
const damage = async (threshold) => {
  await page.waitForFunction(value => window.minimumTargetHealth <= value, threshold, { timeout: 45000 })
  return page.evaluate(() => window.minimumTargetHealth)
}
const resetDamage = () => page.evaluate(() => { window.minimumTargetHealth = 100 })
try {
  await page.goto(new URL('/practice.html', origin).href)
  await page.getByRole('button', { name: 'Practice', exact: true }).tap()
  const started = Date.now()
  await page.locator('#enter-arena').tap()
  await hud.waitFor({ state: 'visible', timeout: 90000 })
  await page.waitForFunction(() => parseInt(document.querySelector('#fps').textContent, 10) > 0, null, { timeout: 60000 })
  results.firstFrameHudMs = Date.now() - started
  assert.equal(await page.locator('#quality').inputValue(), 'auto')
  await page.waitForFunction(() => Number(document.querySelector('#fps').dataset.renderScale) === 1,
    null, { timeout: 30000 })
  results.autoRenderScale = Number(await fps.getAttribute('data-render-scale'))
  results.autoCanvasSize = await page.locator('#arena').evaluate(canvas => [canvas.width, canvas.height])
  assert.deepEqual(results.autoCanvasSize, [874, 402])
  assert.deepEqual(await actions.evaluateAll(buttons => buttons.map(button => button.dataset.action).sort()),
    ['kick', 'punch', 'special'])
  assert.equal(await page.locator('#player-name').textContent(), 'Rama')
  assert.equal(await page.locator('#enemy-name').textContent(), 'Training target')
  await hp.evaluate(element => {
    window.minimumTargetHealth = 100
    new MutationObserver(() => {
      window.minimumTargetHealth = Math.min(window.minimumTargetHealth, Number(element.getAttribute('aria-valuenow')))
    }).observe(element, { attributeFilter: ['aria-valuenow'] })
  })
  await page.screenshot({ path: join(output, 'court.png'), scale: 'css' })
  if (process.env.LANKA_CAPTURE_MOTION) await page.evaluate(() => {
    const stream = document.querySelector('#arena').captureStream(24)
    const recorder = new MediaRecorder(stream, { mimeType: 'video/webm;codecs=vp8' })
    const chunks = []
    window.lankaCapture = new Promise(resolve => {
      recorder.ondataavailable = event => chunks.push(event.data)
      recorder.onstop = () => {
        stream.getTracks().forEach(track => track.stop())
        const reader = new FileReader()
        reader.onload = () => resolve(reader.result)
        reader.readAsDataURL(new Blob(chunks, { type: recorder.mimeType }))
      }
    })
    window.stopLankaCapture = () => recorder.stop()
    recorder.start()
  })
  await page.locator('[data-action="special"]').tap()
  await page.getByText('Brahmastra', { exact: true }).waitFor({ timeout: 30000 })
  await page.screenshot({ path: join(output, 'brahmastra.png'), scale: 'css' })
  results.ultimateHit = await damage(80)

  await pause.tap()
  await page.locator('#pause-view').waitFor({ state: 'visible' })
  await page.locator('#resume').tap()
  await page.locator('#reset-practice').tap()
  await page.waitForFunction(() => document.querySelector('#enemy-health').getAttribute('aria-valuenow') === '100')
  await resetDamage()
  const joystick = await page.locator('#joystick').boundingBox()
  assert.ok(joystick)
  const cdp = await context.newCDPSession(page)
  const center = { id: 1, x: joystick.x + joystick.width * .5, y: joystick.y + joystick.height * .5 }
  const right = { ...center, x: joystick.x + joystick.width * .82 }
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchStart', touchPoints: [center],
  })
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [right] })
  const thumb = page.locator('#joystick .stick-thumb')
  assert.match(await thumb.evaluate(element => element.style.transform), /translate3d\([1-9]/)
  await page.waitForFunction(() => Number(document.querySelector('#fps').dataset.playerX) >= .179)
  await page.waitForTimeout(2000)
  assert.equal(await fps.getAttribute('data-player-x'), '0.180')
  assert.equal(await fps.getAttribute('data-target-x'), '1.000')
  results.heldForwardStaysPlanted = true
  const punch = await page.locator('[data-action="punch"]').boundingBox()
  assert.ok(punch)
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [right,
    { id: 2, x: punch.x + punch.width / 2, y: punch.y + punch.height / 2 }] })
  assert.ok(await page.locator('[data-action="punch"].pressed').isVisible(), 'Punch works while the joystick remains held')
  assert.match(await thumb.evaluate(element => element.style.transform), /translate3d\([1-9]/)
  results.forwardCross = await damage(92)
  assert.equal(results.forwardCross, 92, 'The advancing cross deals eight damage')
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] })
  assert.match(await thumb.evaluate(element => element.style.transform), /translate3d\(0%/)
  assert.equal(await page.locator('#actions .pressed').count(), 0)
  results.multitouchCancellation = true
  await page.locator('#reset-practice').tap()
  await resetDamage()
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [right] })
  await page.waitForTimeout(2000)
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await page.locator('[data-action="kick"]').tap()
  results.touchKick = await damage(90)
  await page.screenshot({ path: join(output, 'court-close.png'), scale: 'css' })
  if (process.env.LANKA_CAPTURE_MOTION) {
    const recording = await page.evaluate(() => {
      window.stopLankaCapture()
      return window.lankaCapture
    })
    await writeFile(join(output, 'lanka-motion.webm'), Buffer.from(recording.split(',')[1], 'base64'))
  }

  await page.evaluate(() => {
    window.testGraphics = document.querySelector('#arena').getContext('webgl2').getExtension('WEBGL_lose_context')
    if (!window.testGraphics) throw new Error('WebGL context loss extension unavailable')
    window.testGraphics.loseContext()
  })
  await page.locator('#reload-arena').waitFor({ state: 'visible' })
  assert.ok(await page.locator('#resume').isDisabled())
  const pausedHealth = await hp.getAttribute('aria-valuenow')
  await page.evaluate(() => window.testGraphics.restoreContext())
  await page.waitForFunction(() => !document.querySelector('#resume').disabled, null, { timeout: 30000 })
  assert.equal(await hp.getAttribute('aria-valuenow'), pausedHealth)
  await page.locator('#resume').tap()
  await page.locator('#pause-view').waitFor({ state: 'hidden' })
  await page.locator('#reset-practice').tap()
  await resetDamage()
  await page.locator('[data-action="special"]').tap()
  await damage(80)
  results.graphicsRecovery = true
  await page.setViewportSize({ width: 402, height: 874 })
  await page.getByText('Rotate to landscape for more room.').waitFor({ state: 'visible' })
  await page.setViewportSize({ width: 874, height: 402 })
  await page.getByText('Rotate to landscape for more room.').waitFor({ state: 'hidden' })
  await pause.tap()
  await page.locator('#pause-view').getByRole('button', { name: 'Settings' }).tap()
  await page.locator('#settings-view').waitFor({ state: 'visible' })
  for (const [quality, scale] of [['low', .76], ['medium', 1.08], ['high', 1.48], ['ultra', 2.4]]) {
    await page.locator('#quality').selectOption(quality)
    await page.locator('#settings-view').getByRole('button', { name: 'Back' }).tap()
    await page.locator('#resume').tap()
    await page.waitForFunction(expected => Number(document.querySelector('#fps').dataset.renderScale) === expected,
      scale, { timeout: 30000 })
    const samples = []
    for (let i = 0; i < 5; i++) {
      await page.waitForTimeout(950)
      samples.push({
        fps: Number(await fps.getAttribute('data-raw-fps')),
        draws: Number(await fps.getAttribute('data-draw-calls')),
      })
    }
    const renderScale = Number(await fps.getAttribute('data-render-scale'))
    assert.equal(renderScale, scale, `${quality} should keep its selected render scale`)
    results.presets.push({ quality, renderScale, medianFps: median(samples.map(sample => sample.fps)), drawCalls: median(samples.map(sample => sample.draws)) })
    if (quality === 'ultra') await page.screenshot({ path: join(output, 'court-ultra.png'), scale: 'css' })
    await pause.tap()
    await page.locator('#pause-view').getByRole('button', { name: 'Settings' }).tap()
  }
  assert.deepEqual(issues, [])
  results.passed = true
} catch (error) {
  results.error = error.stack ?? error.message
  results.issues = issues
  await page.screenshot({ path: join(output, 'failure.png'), scale: 'css', timeout: 10000 }).catch(() => {})
  process.exitCode = 1
} finally {
  console.log(JSON.stringify(results, null, 2))
  await writeFile(join(output, 'browser-results.json'), JSON.stringify(results, null, 2))
  await browser.close()
}
