import type { Combat, Input } from './combat'
import type { Button } from './roster'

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
      if (cpu.move.confirmed && cpu.move.kind === 'kick') return { presses: ['weapon'] }
      return this.held
    }
    if (player.move && gap < 2.7 && this.sequence % 4 !== 0) {
      if (this.sequence % 7 === 0) return { presses: ['dodge'], move: -toward }
      this.held = { block: true, crouch: player.move.kind === 'heavy' }
      return this.held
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
