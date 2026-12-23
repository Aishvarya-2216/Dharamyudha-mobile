import { attackData, type Combat, type Input } from './combat'
import { roster, type Button } from './roster'

export class Opponent {
  private nextDecision = 0
  private held: Input = {}
  private sequence = 0

  input(match: Combat): Input {
    if (match.phase !== 'active') {
      this.held = {}
      this.nextDecision = match.frame + 12
      return {}
    }
    const [player, cpu] = match.fighters
    if (match.frame < this.nextDecision) return this.held
    const gap = Math.abs(player.x - cpu.x)
    const toward = Math.sign(player.x - cpu.x)
    this.sequence++
    this.nextDecision = match.frame + (gap > 2 ? 14 : 10 + this.sequence % 8)
    this.held = {}
    if (cpu.stagger || cpu.knockdown) return this.held
    if (cpu.move) {
      if (cpu.move.confirmed && cpu.move.kind === 'punch') return { presses: ['kick'] }
      if (cpu.move.confirmed && cpu.move.kind === 'kick') {
        if (match.rules === 'prototype') return { presses: ['weapon'] }
        if (cpu.energy >= match.ultimateCost(cpu.id)) return { presses: ['special'] }
      }
      return this.held
    }
    if (player.move && gap < 2.7 && this.sequence % 4 !== 0) {
      if (match.rules === 'lanka') {
        this.held = { move: -toward, crouch: player.move.kind === 'heavy' }
        return this.held
      }
      if (this.sequence % 7 === 0) return { presses: ['dodge'], move: -toward }
      this.held = { block: true, crouch: player.move.kind === 'heavy' }
      return this.held
    }
    if (match.rules === 'lanka') {
      const attacks = roster[cpu.id].attacks
      if (cpu.energy >= match.ultimateCost(cpu.id) && gap <= attackData(cpu.id, 'special', match.rules).reach && this.sequence % 3 === 0) {
        return { presses: ['special'] }
      }
      if (gap > attacks.kick.reach * .92) {
        this.held = { move: toward }
        return this.held
      }
      const attack = gap <= attacks.punch.reach && this.sequence % 2 ? 'punch' : 'kick'
      return { presses: [attack] }
    }
    if (gap > (cpu.id === 'rama' ? 2.9 : 2.2)) {
      this.held = { move: toward, jump: this.sequence % 9 === 0 }
      return this.held
    }
    let attack: Button = 'weapon'
    if (cpu.energy >= 45 && this.sequence % 5 === 0) attack = 'special'
    else if (gap < 1.14 && this.sequence % 3 !== 0) attack = 'punch'
    else if (gap < 1.48 && this.sequence % 2 === 0) attack = 'kick'
    return { presses: [attack], crouch: attack === 'kick' && this.sequence % 6 === 0 }
  }
}
