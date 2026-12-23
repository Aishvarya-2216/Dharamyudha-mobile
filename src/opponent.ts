import { authoredReach } from './collision'
import { attackData, type Combat, type Input } from './combat'
import type { Button, Strike } from './roster'

export type Difficulty = 'easy' | 'normal' | 'hard'
export type Tactic = 'observe' | 'approach' | 'defend' | 'punish' | 'attack' | 'recover'
const profiles = {
  easy: { reaction: 18, interval: 18, defense: .30, punish: .30, combo: .25 },
  normal: { reaction: 12, interval: 12, defense: .58, punish: .62, combo: .62 },
  hard: { reaction: 9, interval: 9, defense: .78, punish: .85, combo: .85 },
}
type Observation = { at: number; x: number; y: number; kind?: Strike; moveFrame: number; start: number; crouch: boolean }

export class Opponent {
  tactic: Tactic = 'observe'
  private nextDecision = 0
  private held: Input = {}
  private observations: Observation[] = []
  private seen?: Observation
  private repeated: Strike[] = []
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
    this.nextDecision = match.frame + profile.interval + Math.floor(this.random() * 6)
    this.held = {}
    const observed = this.seen
    const gap = Math.abs(observed.x - cpu.x)
    const toward = Math.sign(observed.x - cpu.x) || cpu.dir
    if (cpu.stagger || cpu.knockdown) {
      this.tactic = 'recover'
      return {}
    }
    if (cpu.move) {
      this.tactic = 'recover'
      if (cpu.move.confirmed && this.random() < profile.combo) {
        if (cpu.move.kind === 'punch') return { presses: ['kick'] }
        if (cpu.move.kind === 'kick' && cpu.energy >= match.ultimateCost(cpu.id)) return { presses: ['special'] }
      }
      return {}
    }
    const punch = attackData(cpu.id, 'punch', match.rules)
    const kick = attackData(cpu.id, 'kick', match.rules)
    const punchReach = match.rules === 'lanka' ? Math.min(punch.reach, authoredReach(cpu, 'punch', punch.startup)) : punch.reach
    const kickReach = match.rules === 'lanka' ? Math.min(kick.reach, authoredReach(cpu, 'kick', kick.startup)) : kick.reach
    const ultimate = attackData(cpu.id, 'special', match.rules)
    const opponentAttack = observed.kind && attackData(player.id, observed.kind, match.rules)
    const recovering = opponentAttack && observed.moveFrame >= opponentAttack.startup + opponentAttack.active
    if (recovering && gap < kickReach && this.random() < profile.punish) {
      this.tactic = 'punish'
      return { presses: [gap <= punchReach ? 'punch' : 'kick'] }
    }
    if (opponentAttack && !recovering && gap <= opponentAttack.reach + .15 && this.random() < profile.defense) {
      this.tactic = 'defend'
      const lows = this.repeated.filter(kind => kind === 'heavy').length
      this.held = { move: -toward, block: match.rules === 'prototype', crouch: observed.kind === 'heavy' || lows >= 4 }
      return this.held
    }
    if (cpu.energy >= match.ultimateCost(cpu.id) && gap <= ultimate.reach - .15 && (recovering || this.random() < .25)) {
      this.tactic = 'attack'
      return { presses: ['special'] }
    }
    if (gap > kickReach * .88) {
      this.tactic = 'approach'
      this.held = { move: toward }
      return this.held
    }
    this.tactic = 'attack'
    let button: Button = gap <= punchReach && this.random() < .60 ? 'punch' : 'kick'
    if (match.rules === 'prototype' && gap > kickReach) button = 'weapon'
    const sweeping = button === 'kick' && !observed.y && (observed.crouch || this.random() < .16)
    if (match.rules === 'lanka' && !sweeping && this.random() < .42) {
      const vertical = observed.y > .2 ? 1 : 0
      return { presses: [{ button, move: toward, vertical }] }
    }
    return { presses: [button], crouch: sweeping }
  }
}
