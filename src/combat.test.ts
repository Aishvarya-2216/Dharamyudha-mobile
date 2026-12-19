import { describe, expect, it } from 'vitest'
import { Combat, type Hit, type Input } from './combat'
import { Opponent } from './opponent'

function run(match: Combat, frames: number, player: Input = {}, opponent: Input = {}) {
  const hits: Hit[] = []
  for (let i = 0; i < frames; i++) {
    match.step(i ? { ...player, presses: [] } : player, opponent)
    hits.push(...match.events)
  }
  return hits
}

function fight() {
  const match = new Combat('rama', 'fight')
  run(match, 108)
  return match
}

function close(match: Combat) {
  match.fighters[0].x = -.48
  match.fighters[1].x = .48
}

describe('combat', () => {
  it('applies damage once, during the active frames', () => {
    const match = fight()
    close(match)
    expect(run(match, 6, { presses: ['punch'] })).toHaveLength(0)
    expect(run(match, 20)).toMatchObject([{ damage: 6, type: 'hit' }])
    expect(match.fighters[1].hp).toBe(94)
  })

  it('blocks standing attacks and uses crouch block for low attacks', () => {
    const match = fight()
    close(match)
    expect(run(match, 12, { presses: ['punch'] }, { block: true })).toMatchObject([{ damage: 0, type: 'block' }])
    run(match, 30)
    close(match)
    expect(run(match, 19, { crouch: true, presses: ['kick'] }, { block: true })).toMatchObject([{ damage: 16 }])
    expect(match.fighters[1].knockdown).toBeGreaterThan(0)
    run(match, 60)
    close(match)
    expect(run(match, 19, { crouch: true, presses: ['kick'] }, { block: true, crouch: true })).toMatchObject([{ damage: 0 }])
  })

  it('buffers a follow-up during the first hit and scores a combo', () => {
    const match = fight()
    close(match)
    run(match, 8, { presses: ['punch'] })
    expect(run(match, 17, { presses: ['kick'] })).toMatchObject([{ damage: 10 }])
    expect(match.fighters[0].combo).toBe(2)
  })

  it('crouches under high hits and dodges through an active strike', () => {
    const match = fight()
    close(match)
    expect(run(match, 14, { presses: ['punch'] }, { crouch: true })).toHaveLength(0)
    run(match, 18)
    close(match)
    match.step({ presses: ['punch'] })
    run(match, 4)
    match.step({}, { presses: ['dodge'] })
    expect(run(match, 7)).toHaveLength(0)
  })

  it('charges energy for a ranged special and respects energy requirements', () => {
    const match = fight()
    expect(run(match, 24, { presses: ['special'] })).toMatchObject([{ damage: 23, strike: 'special' }])
    expect(match.fighters[0].energy).toBeLessThan(20)
    run(match, 60)
    expect(run(match, 24, { presses: ['special'] })).toHaveLength(0)
  })

  it('handles simultaneous hits independently of player order', () => {
    const match = fight()
    close(match)
    match.step({}, { presses: ['punch'] })
    match.step()
    match.step({ presses: ['punch'] })
    expect(run(match, 6)).toHaveLength(2)
    expect(match.fighters.map(f => f.hp)).toEqual([92, 94])
  })

  it('resolves timeout and KO rounds into a best-of-three winner', () => {
    const match = fight()
    match.clock = 1
    match.fighters[1].hp = 80
    match.step()
    expect(match.wins).toEqual([1, 0])
    run(match, 130 + 108)
    expect(match.round).toBe(2)
    close(match)
    match.fighters[1].hp = 5
    run(match, 8, { presses: ['punch'] })
    run(match, 130)
    expect(match.phase).toBe('finished')
    expect(match.wins).toEqual([2, 0])
  })

  it('uses sudden death at a tied timeout', () => {
    const match = fight()
    match.clock = 1
    match.step()
    expect(match.phase).toBe('active')
    close(match)
    run(match, 8, { presses: ['punch'] })
    expect(match.wins).toEqual([1, 0])
  })

  it('lets the computer approach, attack and win against an idle player', () => {
    const match = new Combat('rama', 'fight')
    const opponent = new Opponent()
    for (let i = 0; i < 4700 && match.phase !== 'finished'; i++) match.step({}, opponent.input(match))
    expect(match.phase).toBe('finished')
    expect(match.wins).toEqual([0, 2])
  })

  it('provides a persistent target and configurable defense in practice', () => {
    const match = new Combat('ravana', 'practice')
    close(match)
    match.practiceGuard = true
    expect(run(match, 19, { presses: ['weapon'] })).toMatchObject([{ type: 'block' }])
    expect(match.fighters[0].energy).toBe(100)
    expect(match.clock).toBe(3600)
  })
})
