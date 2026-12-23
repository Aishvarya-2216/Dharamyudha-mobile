import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { chromium } from 'playwright-core'

const [origin = 'http://127.0.0.1:4178', output = '/tmp/ultimate-presentation'] = process.argv.slice(2)
await mkdir(output, { recursive: true })
const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: [
  '--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
] })
const page = await browser.newPage({ viewport: { width: 640, height: 360 }, hasTouch: true, isMobile: true })
const errors = []
page.on('pageerror', error => errors.push(error.message))
page.on('console', message => { if (message.type() === 'error') errors.push(message.text()) })
await page.addInitScript(() => localStorage.setItem('dharmayudha.settings', JSON.stringify({ quality: 'low', resolution: .55, sound: false, fps: true })))
const report = { device: 'Linux software WebGL, Chromium touch emulation, 640x360 at Low/55% resolution', attempts: [] }
try {
  for (const id of ['rama', 'ravana']) {
    await page.goto(new URL('/practice.html', origin).href)
    await page.locator('#home [data-mode="practice"]').tap()
    await page.locator('[data-fighter="' + id + '"]').tap()
    await page.locator('#enter-arena').tap()
    await page.locator('#hud').waitFor({ state: 'visible', timeout: 90000 })
    await page.waitForFunction(() => document.querySelector('#fps').dataset.fighters?.includes('Fighting Idle'), null, { timeout: 60000 })
    await page.waitForTimeout(3000)
    await page.locator('#fps').evaluate(element => {
      window.poseSamples = []
      new MutationObserver(() => {
        const sample = JSON.parse(element.dataset.fighters || '[]')[0]
        if (sample) window.poseSamples.push(sample)
      }).observe(element, { attributeFilter: ['data-fighters'] })
    })
    for (let attempt = 0; attempt < 3; attempt++) {
      await page.locator('#reset-practice').tap()
      await page.waitForFunction(() => JSON.parse(document.querySelector('#fps').dataset.fighters || '[]')[0]?.clip === 'Fighting Idle')
      await page.evaluate(() => { window.poseSamples = [] })
      if (attempt === 1) {
        await page.locator('[data-action="punch"]').tap()
        await page.waitForFunction(() => JSON.parse(document.querySelector('#fps').dataset.fighters || '[]')[0]?.clip === 'Lead Jab')
      }
      await page.locator('[data-action="special"]').tap()
      const clip = id === 'rama' ? 'Standing Draw Arrow' : 'Great Sword Casting'
      await page.waitForFunction(name => window.poseSamples.some(sample => sample.clip === name && sample.weaponVisible), clip, { timeout: 45000 })

      await page.waitForFunction(name => {
        const samples = window.poseSamples
        return samples.some(sample => sample.clip === name) && samples.at(-1)?.clip === 'Fighting Idle' && !samples.at(-1)?.weaponVisible
      }, clip, { timeout: 45000 })
      const samples = await page.evaluate(() => window.poseSamples)
      const cast = samples.filter(sample => sample.clip === clip)
      report.lastCast = cast
      assert.ok(cast.length >= 3, id + ' has multiple rendered draw/swing poses')
      assert.ok(cast.every(sample => sample.weaponVisible), id + ' equipment stays visible throughout the weapon clip')
      const span = Math.max(...cast.map(sample => sample.frame)) - Math.min(...cast.map(sample => sample.frame))
      assert.ok(span > 20, id + ' weapon animation advances')
      assert.equal(samples.at(-1).weaponVisible, false, id + ' hides equipment after recovery')
      if (!attempt) await page.screenshot({ path: join(output, id + '-recovery.png'), scale: 'css' })
      report.attempts.push({ id, attempt, renderedPoses: cast.length, animationFrameSpan: span, passed: true })
    }
  }
  assert.deepEqual(errors, [])
  report.passed = true
} catch (error) {
  report.error = error.stack
  report.errors = errors
  await page.screenshot({ path: join(output, 'failure.png'), timeout: 15000 }).catch(() => {})
  process.exitCode = 1
} finally {
  await writeFile(join(output, 'ultimate-results.json'), JSON.stringify(report, null, 2))
  console.log(JSON.stringify(report, null, 2))
  await browser.close()
}
