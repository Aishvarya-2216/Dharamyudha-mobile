import { expect, it } from 'vitest'
import { FixedClock } from './fixed-clock'
it('preserves sixty simulation ticks per second across fast and slow rendering', () => {
  for (const fps of [6, 15, 30, 60, 120]) {
    const clock = new FixedClock()
    let frames = 0
    for (let render = 0; render < fps * 10; render++) {
      clock.add(1 / fps)
      while (clock.step()) frames++
    }
    expect(frames).toBe(600)
  }
})
it('consumes authored hitstop without discarding remaining catch-up time', () => {
  const clock = new FixedClock()
  clock.add(.5)
  expect(clock.step()).toBe(true)
  clock.hold(2 / 60)
  let remaining = 0
  while (clock.step()) remaining++
  expect(remaining).toBe(27)
  clock.add(1)
  clock.reset()
  expect(clock.step()).toBe(false)
})
