import { authoredReach } from './collision'
import { attackData, STAGE_EDGE, type Combat, type Input } from './combat'
import type { Button, FighterId, Strike } from './roster'

export type Difficulty = 'easy' | 'normal' | 'hard'
export type Tactic = 'observe' | 'approach' | 'neutral' | 'bait' | 'retreat' | 'defend' | 'evade' | 'punish' | 'attack' | 'recover'

const profiles = {
  easy: { reaction: 22, interval: 16, defense: .30, punish: .36, combo: .30, aggression: .55, roll: .16, jump: .08, retreat: .24, neutral: .30 },
  normal: { reaction: 15, interval: 10, defense: .54, punish: .62, combo: .62, aggression: .70, roll: .27, jump: .14, retreat: .28, neutral: .21 },
  hard: { reaction: 9, interval: 7, defense: .72, punish: .84, combo: .82, aggression: .80, roll: .38, jump: .20, retreat: .34, neutral: .14 },
}
const personalities: Record<FighterId, { preferred: number; aggression: number; bait: number; sweep: number; roll: number }> = {
  rama: { preferred: 1.52, aggression: .61, bait: .26, sweep: .18, roll: .05 },
  ravana: { preferred: 1.34, aggression: .78, bait: .12, sweep: .32, roll: .01 },
}
type Observation = { at: number; x: number; y: number; kind?: Strike; moveFrame: number; start: number; crouch: boolean }
type AttackChoice = 'punch' | 'kick' | 'heavy'

export class Opponent {
  tactic: Tactic = 'observe'
  private nextDecision = 0
  private held: Input = {}
  private observations: Observation[] = []
  private seen?: Observation
  private repeated: Strike[] = []
  private recentAttacks: Strike[] = []
  private lastAttackStart = -1
  private lastFrame = -1

  constructor(readonly difficulty: Difficulty = 'normal', private seed = 0x581f) {}

  private random() {
    this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0
    return this.seed / 4294967296
  }

  input(match: Combat, side: 0 | 1 = 1): Input {
    const cpu = match.fighters[side]
    const player = match.fighters[side === 0 ? 1 : 0]
    const profile = profiles[this.difficulty]
    if (match.frame < this.lastFrame || match.phase !== 'active') {
      this.observations = []
      this.seen = undefined
      this.held = {}
      this.nextDecision = match.frame + profile.reaction
      this.lastAttackStart = -1
      this.repeated = []
      this.recentAttacks = []
      this.lastFrame = match.frame
      this.tactic = 'observe'
      return {}
    }
    this.lastFrame = match.frame
    this.observations.push({ at: match.frame, x: player.x, y: player.y, kind: player.move?.kind,
      moveFrame: player.move?.frame ?? 0, start: player.move ? match.frame - player.move.frame : -1, crouch: player.crouch })
    while (this.observations[0]?.at <= match.frame - profile.reaction) this.seen = this.observations.shift()
    if (this.seen?.kind && this.seen.start !== this.lastAttackStart) {
      this.lastAttackStart = this.seen.start
      this.repeated.push(this.seen.kind)
      if (this.repeated.length > 8) this.repeated.shift()
    }
    if (!this.seen || match.frame < this.nextDecision) return this.held
    this.nextDecision = match.frame + profile.interval + Math.floor(this.random() * 5)
    this.held = {}
    const observed = this.seen
    const gap = Math.abs(player.x - cpu.x)
    const toward = Math.sign(observed.x - cpu.x) || Math.sign(player.x - cpu.x) || cpu.dir
    const away = -toward
    const personality = personalities[cpu.id]
    const cpuNearEdge = away > 0 ? STAGE_EDGE - cpu.x < 1.05 : cpu.x + STAGE_EDGE < 1.05
    const playerNearEdge = Math.abs(player.x) > STAGE_EDGE - 1.05

    if (cpu.stagger || cpu.knockdown) {
      this.tactic = 'recover'
      return {}
    }
    if (cpu.move) {
      this.tactic = 'recover'
      if (cpu.move.confirmed && this.random() < profile.combo) {
        if (cpu.move.kind === 'punch') return this.press('kick', toward, observed)
        if (cpu.move.kind === 'kick' && cpu.energy >= match.ultimateCost(cpu.id)) return { presses: ['special'] }
      }
      return {}
    }

    const punchReach = match.rules === 'lanka'
      ? Math.min(attackData(cpu.id, 'punch', match.rules).reach, authoredReach(cpu, 'punch', attackData(cpu.id, 'punch', match.rules).startup))
      : attackData(cpu.id, 'punch', match.rules).reach
    const kickReach = match.rules === 'lanka'
      ? Math.min(attackData(cpu.id, 'kick', match.rules).reach, authoredReach(cpu, 'kick', attackData(cpu.id, 'kick', match.rules).startup))
      : attackData(cpu.id, 'kick', match.rules).reach
    const ultimate = attackData(cpu.id, 'special', match.rules)
    const opponentAttack = observed.kind && attackData(player.id, observed.kind, match.rules)
    const recovering = opponentAttack && observed.moveFrame >= opponentAttack.startup + opponentAttack.active
    const threatening = opponentAttack && !recovering && gap <= opponentAttack.reach + .22
    const attackReach = Math.max(punchReach, kickReach)

    if (recovering && gap <= kickReach + .22 && this.random() < profile.punish) {
      this.tactic = 'punish'
      return this.press(gap <= punchReach ? 'punch' : 'kick', toward, observed)
    }

    if (threatening && this.random() < profile.defense) {
      if (cpuNearEdge && gap <= 2.65 && cpu.rollCooldown === 0 && this.random() < profile.roll + personality.roll) {
        this.tactic = 'evade'
        return { roll: toward as -1 | 1 }
      }
      if (!cpuNearEdge && this.random() < profile.roll + personality.roll && cpu.rollCooldown === 0) {
        this.tactic = 'evade'
        return { roll: away as -1 | 1 }
      }
      this.tactic = 'defend'
      const lows = this.repeated.filter(kind => kind === 'heavy').length
      this.held = { move: cpuNearEdge ? toward : away, block: match.rules === 'prototype',
        crouch: observed.kind === 'heavy' || lows >= 4 }
      return this.held
    }

    if (cpu.energy >= match.ultimateCost(cpu.id) && gap <= ultimate.reach - .15 &&
      (recovering || this.random() < .22)) {
      this.tactic = 'attack'
      return { presses: ['special'] }
    }

    if (gap > attackReach + .36) {
      if (playerNearEdge && gap < personality.preferred + .32 &&
        this.random() < profile.retreat * .5) {
        this.tactic = 'bait'
        this.held = { move: away }
        return this.held
      }
      this.tactic = 'approach'
      this.held = { move: toward }
      return this.held
    }

    if (gap < .98) {
      if (cpuNearEdge && gap <= 2.65 && cpu.rollCooldown === 0 &&
        this.random() < profile.roll + personality.roll) {
        this.tactic = 'evade'
        return { roll: toward as -1 | 1 }
      }
      if (!cpuNearEdge && this.random() < profile.retreat) {
        this.tactic = 'retreat'
        this.held = { move: away }
        return this.held
      }
    }

    if (gap > .98 && gap <= 2.65 && cpu.rollCooldown === 0 &&
      (cpuNearEdge || this.random() < profile.jump * (cpu.id === 'rama' ? 1 : .7))) {
      this.tactic = 'evade'
      return { move: toward, jump: true }
    }

    if (this.random() < Math.max(profile.neutral, personality.bait)) {
      this.tactic = this.random() < personality.bait ? 'bait' : 'neutral'
      return {}
    }
    if (gap <= attackReach + .18 && this.random() < profile.aggression * personality.aggression) {
      this.tactic = 'attack'
      const choice = this.chooseAttack(cpu.id, gap, punchReach, kickReach)
      return choice === 'heavy'
        ? this.press('kick', toward, observed, -1, 'heavy')
        : this.press(choice, toward, observed)
    }
    if (gap > personality.preferred + .12) {
      this.tactic = 'approach'
      this.held = { move: toward }
      return this.held
    }
    this.tactic = 'neutral'
    return {}
  }

  private chooseAttack(id: FighterId, gap: number, punchReach: number, kickReach: number): AttackChoice {
    const options: { kind: AttackChoice; weight: number; reach: number }[] = [
      { kind: 'punch', weight: id === 'rama' ? .55 : .36, reach: punchReach },
      { kind: 'kick', weight: id === 'rama' ? .37 : .40, reach: kickReach },
      { kind: 'heavy', weight: id === 'rama' ? .08 : .24, reach: attackData(id, 'heavy', 'lanka').reach },
    ]
    const eligible = options.filter(option => gap <= option.reach + .08)
    const candidates = eligible.length ? eligible : options.filter(option => option.kind !== 'heavy')
    const weighted = candidates.map(option => ({ ...option,
      weight: option.weight * (this.recentAttacks.at(-1) === option.kind ? .28 :
        this.recentAttacks.slice(-3).includes(option.kind) ? .62 : 1) }))
    let pick = this.random() * weighted.reduce((total, item) => total + item.weight, 0)
    const choice = weighted.find(item => (pick -= item.weight) <= 0)?.kind ?? weighted[0].kind
    return choice
  }

  private press(button: Button, toward: number, observed: Observation, vertical = 0, kind?: Strike): Input {
    const strike = kind ?? button as Strike
    this.recentAttacks.push(strike)
    if (this.recentAttacks.length > 8) this.recentAttacks.shift()
    const height = vertical || (observed.y > .3 && button === 'punch' ? 1 : 0)
    const attack = { button, move: toward, vertical: height as -1 | 0 | 1 }
    return { presses: [attack] }
  }
}
