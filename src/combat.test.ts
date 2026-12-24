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

describe('Lanka battle rules', () => {
  it('allows directional rolls to cross sides and blocks roll spam for both fighters', () => {
    for (const id of ['rama', 'ravana'] as const) for (const side of [0, 1] as const) for (const direction of [-1, 1] as const) {
      const match = new Combat(id, 'fight', 'lanka')
      run(match, 108)
      const fighter = match.fighters[side]
      const opponent = match.fighters[side === 0 ? 1 : 0]
      fighter.x = direction === 1 ? -.48 : .48
      opponent.x = fighter.x + direction * .96
      fighter.dir = direction
      const roll = { roll: direction as -1 | 1 }
      match.step(side === 0 ? roll : {}, side === 1 ? roll : {})
      expect(fighter.roll?.direction).toBe(direction)
      run(match, 80, side === 0 ? roll : {}, side === 1 ? roll : {})
      expect(fighter.roll).toBeNull()
      expect((fighter.x - opponent.x) * direction).toBeGreaterThan(.82)
      expect(fighter.dir).toBe(-direction)
      expect(fighter.rollCooldown).toBeGreaterThan(0)
      match.step()
      match.step(side === 0 ? roll : {}, side === 1 ? roll : {})
      expect(fighter.roll).toBeNull()
    }
  })

  it('keeps roll startup vulnerable but avoids attacks during the evasion window', () => {
    const startup = new Combat('rama', 'fight', 'lanka')
    run(startup, 108)
    close(startup)
    const startupTarget = startup.fighters[1]
    expect(run(startup, 7, { presses: ['punch'] }, { roll: 1 })).toMatchObject([{ type: 'hit', damage: 6 }])
    expect(startupTarget.roll).toBeNull()

    const evading = new Combat('rama', 'fight', 'lanka')
    run(evading, 108)
    close(evading)
    const evadingTarget = evading.fighters[1]
    evading.step({}, { roll: 1 })
    run(evading, 4)
    expect(run(evading, 10, { presses: ['punch'] })).toEqual([])
    expect(evadingTarget.hp).toBe(100)
    expect(evadingTarget.roll?.frame).toBeGreaterThanOrEqual(8)
  })

  it('jumps directionally over either opponent and updates facing after landing', () => {
    for (const id of ['rama', 'ravana'] as const) for (const side of [0, 1] as const) for (const direction of [-1, 1] as const) {
      const match = new Combat(id, 'fight', 'lanka')
      run(match, 108)
      const fighter = match.fighters[side]
      const opponent = match.fighters[side === 0 ? 1 : 0]
      fighter.x = direction === 1 ? -.48 : .48
      opponent.x = fighter.x + direction * .96
      fighter.dir = direction
      const jump = { move: direction, jump: true }
      run(match, 80, side === 0 ? jump : {}, side === 1 ? jump : {})
      expect(fighter.y).toBe(0)
      expect((fighter.x - opponent.x) * direction).toBeGreaterThan(0)
      expect(fighter.dir).toBe(-direction)
    }
  })

  it('keeps a stationary practice target from undoing a valid roll or jump crossing', () => {
    for (const movement of ['roll', 'jump'] as const) {
      const match = new Combat('rama', 'practice', 'lanka')
      const [fighter, target] = match.fighters
      fighter.x = -.48
      target.x = .48
      const input = movement === 'roll' ? { roll: 1 as const } : { move: 1, jump: true }
      run(match, 80, input)
      expect(target.x).toBe(.48)
      expect(fighter.x - target.x).toBeGreaterThan(.82)
    }
  })

  it('uses ninety-second rounds by default and accepts longer match timers', () => {
    const normal = new Combat('rama', 'fight', 'lanka')
    run(normal, 108)
    expect(normal.clock).toBe(90 * 60)
    run(normal, 60)
    expect(normal.clock).toBe(89 * 60)
    expect(new Combat('rama', 'fight', 'lanka', 120).clock).toBe(120 * 60)
  })

  it('keeps a committed ultimate through ordinary hits and lets a low sweep interrupt it', () => {
    const match = new Combat('rama', 'fight', 'lanka')
    run(match, 108)
    close(match)
    match.fighters[0].energy = 100
    run(match, 11, { presses: ['special'] })
    run(match, 11, {}, { presses: ['punch'] })
    expect(match.fighters[0].hp).toBe(92)
    expect(match.fighters[0].move?.kind).toBe('special')
    expect(match.fighters[0].stagger).toBe(0)
    run(match, 110)
    close(match)
    match.fighters[0].energy = 100
    run(match, 8, { presses: ['special'] })
    const hits = run(match, 22, {}, { crouch: true, presses: ['kick'] })
    expect(hits).toMatchObject([{ interruptedUltimate: 'rama' }])
    expect(match.fighters[0].move).toBeNull()
  })

  it('distinguishes hit reactions and leaves enough time for a victory celebration', () => {
    const match = new Combat('rama', 'fight', 'lanka')
    run(match, 108)
    close(match)
    run(match, 8, { presses: ['punch'] })
    expect(match.fighters[1].reaction).toBe('head')
    expect(match.fighters[1].reactionSerial).toBe(1)
    run(match, 35)
    close(match)
    run(match, 12, { presses: ['kick'] }, { block: true })
    expect(match.fighters[1].reaction).toBe('block')
    run(match, 45)
    close(match)
    match.fighters[1].hp = 1
    run(match, 8, { presses: ['punch'] })
    expect(match.phase).toBe('round-over')
    expect(match.roundWinner).toBe(0)
    run(match, 270)
    expect(match.phase).toBe('round-over')
    run(match, 61)
    expect(match.phase).toBe('ready')
  })

  it('holds both fighters at contact without sliding through each other', () => {
    const match = new Combat('rama', 'fight', 'lanka')
    run(match, 108)
    run(match, 90, { move: 1 }, { move: -1 })
    const [rama, ravana] = match.fighters
    expect(ravana.x - rama.x).toBeCloseTo(.82)
    expect([rama.motion, ravana.motion]).toEqual([0, 0])
    const positions = [rama.x, ravana.x]
    run(match, 180, { move: 1 }, { move: -1 })
    expect(rama.x).toBeCloseTo(positions[0])
    expect(ravana.x).toBeCloseTo(positions[1])
  })

  it('strikes with Ravana’s sword only during the sampled swing window', () => {
    const match = new Combat('ravana', 'practice', 'lanka')
    close(match)
    expect(run(match, 44, { presses: ['special'] })).toHaveLength(0)
    expect(run(match, 1)).toMatchObject([{ attacker: 0, strike: 'special', type: 'hit', damage: 31 }])
    expect(run(match, 12)).toHaveLength(0)
  })

  it('plants the target and stops moving after a long held forward input', () => {
    const match = new Combat('rama', 'practice', 'lanka')
    const [rama, target] = match.fighters
    const x = target.x
    run(match, 240, { move: 1 })
    expect(target.x).toBe(x)
    expect(rama.x).toBeCloseTo(x - .82)
    expect(rama.motion).toBe(0)
    expect(run(match, 22, { move: 1, presses: ['punch'] })).toMatchObject([{ damage: 8 }])
    run(match, 240, { move: 1 })
    expect(target.x).toBe(x)
    expect(rama.x).toBeCloseTo(x - .82)
    expect(rama.motion).toBe(0)
    match.step({ move: -1 })
    expect(rama.x).toBeLessThan(x - .82)
  })

  it('keeps the direction sampled on press and mirrors moves when Rama changes sides', () => {
    const match = new Combat('rama', 'practice', 'lanka')
    close(match)
    match.step({ move: -1, presses: [{ button: 'punch', move: 1, vertical: 0 }] })
    expect(match.fighters[0].move?.style).toBe('cross')
    expect(run(match, 12)).toMatchObject([{ damage: 8 }])

    const mirrored = new Combat('rama', 'practice', 'lanka')
    mirrored.fighters[0].x = .48
    mirrored.fighters[1].x = -.48
    mirrored.step({ presses: [{ button: 'kick', move: -1, vertical: 0 }] })
    expect(mirrored.fighters[0].move?.style).toBe('roundhouse')
    expect(run(mirrored, 17)).toMatchObject([{ damage: 12 }])
  })

  it('gives an up attack priority over jumping and does not jump again on a held stick', () => {
    const match = new Combat('rama', 'practice', 'lanka')
    close(match)
    run(match, 2, { jump: true })
    match.step({ jump: true, presses: [{ button: 'punch', move: 0, vertical: 1 }] })
    expect(match.fighters[0].move?.style).toBe('uppercut')
    expect(run(match, 52, { jump: true })).toMatchObject([{ damage: 9 }])
    expect(match.fighters[0].y).toBe(0)
    match.step()
    run(match, 7, { jump: true })
    expect(match.fighters[0].y).toBeGreaterThan(0)
    run(match, 70, { jump: true })
    expect(match.fighters[0].y).toBe(0)
  })

  it('keeps a jab active on contact and converts a confirmed follow-up to a cross', () => {
    const match = new Combat('rama', 'practice', 'lanka')
    close(match)
    expect(run(match, 8, { presses: ['punch'] })).toMatchObject([{ damage: 6 }])
    expect(match.fighters[0].move?.style).toBeUndefined()
    expect(run(match, 15, { presses: ['punch'] })).toMatchObject([{ damage: 8 }])
    expect(match.fighters[0].combo).toBe(2)
  })

  it('blocks when retreating on either side and releases guard when moving forward', () => {
    const match = new Combat('rama', 'fight', 'lanka')
    run(match, 108)
    close(match)
    match.step({ move: -1 }, { move: 1 })
    expect(match.fighters.map(f => f.guard)).toEqual([true, true])
    match.step({ move: 1 }, { move: -1 })
    expect(match.fighters.map(f => f.guard)).toEqual([false, false])
    match.fighters[0].x = .55
    match.fighters[1].x = -.55
    match.step({ move: 1 }, { move: -1 })
    expect(match.fighters.map(f => f.guard)).toEqual([true, true])
  })

  it('releases Brahmastra after startup and keeps it in flight if Rama is interrupted', () => {
    const match = new Combat('rama', 'fight', 'lanka')
    run(match, 108)
    match.fighters[0].x = -2
    match.fighters[1].x = 2
    match.fighters[0].energy = 100
    expect(run(match, 47, { presses: ['special'] })).toEqual([])
    expect(match.arrow).not.toBeNull()
    expect(match.fighters[1].hp).toBe(100)
    match.fighters[0].move = null
    match.fighters[0].stagger = 20
    expect(run(match, 20)).toMatchObject([{ attacker: 0, strike: 'special', damage: 23 }])
    expect(match.arrow).toBeNull()
    expect(match.fighters[1].knockdown).toBeGreaterThan(0)
  })

  it('accepts weapon moves only through a full-meter ultimate, for both fighters', () => {
    for (const id of ['rama', 'ravana'] as const) {
      const match = new Combat(id, 'fight', 'lanka')
      run(match, 108)
      close(match)
      const player = match.fighters[0]
      expect(player.energy).toBe(0)
      match.step({ presses: ['weapon', 'dodge', 'special'] })
      expect(player.move).toBeNull()
      expect(player.dodge).toBe(0)
      player.energy = 100
      const hits = run(match, 58, { presses: ['special'] })
      expect(hits).toMatchObject([{ attacker: 0, strike: 'special', type: 'hit' }])
      expect(player.energy).toBeLessThan(20)
    }
  })
})

describe('combat', () => {
  it('completes three full rounds for either selected fighter', () => {
    for (const id of ['rama', 'ravana'] as const) {
      const match = new Combat(id, 'fight', 'lanka', 1)
      const roundWinners = [0, 1, 0] as const
      for (let round = 0; round < roundWinners.length; round++) {
        while (match.phase !== 'active') match.step()
        expect(match.round).toBe(round + 1)
        const winner = roundWinners[round]
        match.fighters[0].hp = winner === 0 ? 100 : 1
        match.fighters[1].hp = winner === 1 ? 100 : 1
        match.clock = 1
        match.step()
        expect(match.phase).toBe('round-over')
        if (round < roundWinners.length - 1) run(match, 330)
      }
      run(match, 330)
      expect(match.phase).toBe('finished')
      expect(match.wins).toEqual([2, 1])
    }
  })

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
