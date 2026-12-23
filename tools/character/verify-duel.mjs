import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { chromium } from 'playwright-core'

const [origin = 'http://127.0.0.1:4178', output = '/tmp/lanka-duel'] = process.argv.slice(2)
await mkdir(output, { recursive: true })
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH ?? '/usr/bin/chromium',
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
})
const page = await browser.newPage({ viewport: { width: 640, height: 360 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true })
const result = { renderer: 'Linux Chromium, SwiftShader software WebGL 2', viewport: [640, 360] }
const errors = []
page.on('pageerror', error => errors.push(error.message))
page.on('console', message => {
  if (message.type() === 'error' && /shader|compile|uncaught/i.test(message.text())) errors.push(message.text())
})
const fetched = new Set()
page.on('response', response => {
  if (response.ok() && response.url().endsWith('-mobile.glb')) fetched.add(response.url().split('/').pop())
})
const shot = file => page.screenshot({ path: join(output, file + '.png'), scale: 'css', timeout: 60000 })
const fps = page.locator('#fps')
const health = side => page.locator('#' + side + '-health')
await page.addInitScript(() => localStorage.setItem('dharmayudha.settings', JSON.stringify({
  quality: 'low', resolution: .55, fps: true, sound: false,
})))
async function enter(mode, fighter) {
  await page.goto(new URL('/practice.html', origin).href)
  await page.locator('#home [data-mode="' + mode + '"]').tap()
  await page.locator('[data-fighter="' + fighter + '"]').tap()
  await page.locator('#enter-arena').tap()
  await page.locator('#hud').waitFor({ state: 'visible', timeout: 90000 })
  await page.waitForFunction(() => +document.querySelector('#fps').dataset.drawCalls > 0, null, { timeout: 90000 })
}
try {
  await enter('fight', 'rama')
  assert.equal(await page.locator('#player-name').textContent(), 'Rama')
  assert.equal(await page.locator('#enemy-name').textContent(), 'Ravana')
  assert.equal(await page.locator('#actions button').count(), 3)
  assert.equal(await page.locator('#practice-tools').isVisible(), false)
  assert.ok(Number(await page.locator('#player-energy').getAttribute('aria-valuenow')) < 100, 'The duel starts without a full ultimate meter')
  assert.deepEqual([...fetched].sort(), ['rama-mobile.glb', 'ravana-mobile.glb'])
  await page.waitForFunction(() => +document.querySelector('#player-health').getAttribute('aria-valuenow') < 100,
    null, { timeout: 90000 })
  await shot('rama-vs-ravana')
  result.cpuHitRama = +await health('player').getAttribute('aria-valuenow')
  result.duelDrawCalls = +await fps.getAttribute('data-draw-calls')

  await enter('practice', 'ravana')
  assert.equal(await page.locator('#player-name').textContent(), 'Ravana')
  assert.equal(await page.locator('#enemy-name').textContent(), 'Training target')
  await shot('ravana-ready')
  await page.keyboard.down('KeyD')
  await page.waitForFunction(() => +document.querySelector('#fps').dataset.playerX >= .179, null, { timeout: 45000 })
  await page.keyboard.up('KeyD')
  await health('enemy').evaluate(element => {
    window.minimumHealth = 100
    new MutationObserver(() => {
      window.minimumHealth = Math.min(window.minimumHealth, Number(element.getAttribute('aria-valuenow')))
    }).observe(element, { attributeFilter: ['aria-valuenow'] })
  })
  await page.locator('[data-action="special"]').tap()
  await page.getByText('Lanka’s Wrath', { exact: true }).waitFor({ timeout: 35000 })
  await shot('ravana-sword')
  await page.waitForFunction(() => window.minimumHealth <= 69, null, { timeout: 60000 })
  result.swordHitTarget = await page.evaluate(() => window.minimumHealth)
  assert.equal(result.swordHitTarget, 69)
  await shot('ravana-sword-contact')
  await page.waitForFunction(() => !document.querySelector('#announcement').textContent && +document.querySelector('#enemy-health').getAttribute('aria-valuenow') > 69,
    null, { timeout: 60000 })
  await shot('ravana-recovery')
  assert.deepEqual(errors, [])
  result.passed = true
} catch (error) {
  result.error = error.stack
  result.browserErrors = errors
  await shot('failure').catch(() => {})
  process.exitCode = 1
} finally {
  console.log(JSON.stringify(result, null, 2))
  await writeFile(join(output, 'duel-results.json'), JSON.stringify(result, null, 2))
  await browser.close()
}
