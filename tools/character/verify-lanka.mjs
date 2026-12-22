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
const context = await browser.newContext({ viewport: { width: 874, height: 402 }, isMobile: true, hasTouch: true })
const page = await context.newPage()
const issues = []
page.on('pageerror', error => issues.push(error.message))
page.on('response', response => {
  if (response.status() >= 400 && /\.(glb|webp|js)(\?|$)/.test(response.url())) {
    issues.push(`${response.status()} ${response.url()}`)
  }
})
await page.addInitScript(() => localStorage.setItem('dharmayudha.settings', JSON.stringify({
  quality: 'low', resolution: .8, fps: true, sound: false,
})))
const results = { viewport: [874, 402], device: 'Linux Chromium, SwiftShader software WebGL 2', presets: [] }
const hud = page.locator('#hud')
const hp = page.locator('#enemy-health')
const actions = page.locator('#actions button')
const pause = page.locator('#pause-button')
const fps = page.locator('#fps')
const median = values => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)]
try {
  await page.goto(new URL('/prototype.html?rules=lanka', origin).href)
  await page.getByRole('button', { name: 'Practice', exact: true }).tap()
  const started = Date.now()
  await page.locator('#enter-arena').tap()
  await hud.waitFor({ state: 'visible', timeout: 90000 })
  await page.waitForFunction(() => parseInt(document.querySelector('#fps').textContent, 10) > 0, null, { timeout: 60000 })
  results.firstFrameHudMs = Date.now() - started
  assert.deepEqual(await actions.evaluateAll(buttons => buttons.map(button => button.dataset.action).sort()),
    ['kick', 'punch', 'special'])
  assert.equal(await page.locator('#player-name').textContent(), 'Rama')
  assert.equal(await page.locator('#enemy-name').textContent(), 'Training target')
  await page.screenshot({ path: join(output, 'court.png') })
  await page.locator('[data-action="special"]').tap()
  await page.getByText('Brahmastra', { exact: true }).waitFor({ timeout: 30000 })
  await page.screenshot({ path: join(output, 'brahmastra.png') })
  await page.waitForFunction(() => +document.querySelector('#enemy-health').getAttribute('aria-valuenow') <= 80,
    null, { timeout: 45000 })
  results.ultimateHit = Number(await hp.getAttribute('aria-valuenow'))

  await pause.tap()
  await page.locator('#pause-view').waitFor({ state: 'visible' })
  await page.locator('#resume').tap()
  await page.locator('#reset-practice').tap()
  await page.waitForFunction(() => document.querySelector('#enemy-health').getAttribute('aria-valuenow') === '100')
  const joystick = await page.locator('#joystick').boundingBox()
  assert.ok(joystick)
  const cdp = await context.newCDPSession(page)
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ id: 1, x: joystick.x + joystick.width * .82, y: joystick.y + joystick.height * .5 }],
  })
  await page.waitForTimeout(2000)
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await page.locator('[data-action="kick"]').tap()
  await page.waitForFunction(() => +document.querySelector('#enemy-health').getAttribute('aria-valuenow') < 100,
    null, { timeout: 35000 })
  results.touchKick = Number(await hp.getAttribute('aria-valuenow'))
  await page.setViewportSize({ width: 402, height: 874 })
  await page.getByText('Rotate to landscape for more room.').waitFor({ state: 'visible' })
  await page.setViewportSize({ width: 874, height: 402 })
  await page.getByText('Rotate to landscape for more room.').waitFor({ state: 'hidden' })
  await pause.tap()
  await page.locator('#pause-view').getByRole('button', { name: 'Settings' }).tap()
  await page.locator('#settings-view').waitFor({ state: 'visible' })
  for (const quality of ['low', 'medium', 'high', 'ultra']) {
    await page.locator('#quality').selectOption(quality)
    await page.locator('#settings-view').getByRole('button', { name: 'Back' }).tap()
    await page.locator('#resume').tap()
    const samples = []
    for (let i = 0; i < 5; i++) {
      await page.waitForTimeout(950)
      samples.push({
        fps: Number(await fps.getAttribute('data-raw-fps')),
        draws: Number(await fps.getAttribute('data-draw-calls')),
      })
    }
    results.presets.push({ quality, medianFps: median(samples.map(sample => sample.fps)), drawCalls: median(samples.map(sample => sample.draws)) })
    if (quality === 'ultra') await page.screenshot({ path: join(output, 'court-ultra.png') })
    await pause.tap()
    await page.locator('#pause-view').getByRole('button', { name: 'Settings' }).tap()
  }
  assert.deepEqual(issues, [])
  results.passed = true
} catch (error) {
  results.error = error.message
  results.issues = issues
  await page.screenshot({ path: join(output, 'failure.png'), timeout: 10000 }).catch(() => {})
  process.exitCode = 1
} finally {
  console.log(JSON.stringify(results, null, 2))
  await writeFile(join(output, 'browser-results.json'), JSON.stringify(results, null, 2))
  await browser.close()
}
