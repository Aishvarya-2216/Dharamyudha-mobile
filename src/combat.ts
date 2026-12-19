import { roster, type Button, type FighterId, type Strike } from './roster'

export const HZ = 60
export const STAGE_EDGE = 5.5
const ROUND_FRAMES = 60 * HZ
const BUFFER = 15
const GRAVITY = 19
const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n))
export interface Input {
  move?: number
  jump?: boolean
  crouch?: boolean
  block?: boolean
  presses?: readonly Button[]
}
interface Move {
  kind: Strike
  frame: number
  contacted: boolean
  confirmed: boolean
}
export interface Fighter {
  id: FighterId
  x: number
  y: number
  vy: number
  dir: 1 | -1
  hp: number
  energy: number
  motion: number
  crouch: boolean
  guard: boolean
  stagger: number
  knockdown: number
  dodge: number
  dodgeDir: number
  recoil: number
  move: Move | null
  buffer: { kind: Strike | 'dodge'; expires: number }[]
  combo: number
  comboUntil: number
}
export interface Hit {
  type: 'hit' | 'block'
  attacker: 0 | 1
  strike: Strike
  x: number
  y: number
  damage: number
}
export type Mode = 'fight' | 'practice' | 'story'
export type Phase = 'ready' | 'active' | 'round-over' | 'finished'

function fighter(id: FighterId, side: 0 | 1): Fighter {
  return {
    id, x: side === 0 ? -1 : 1, y: 0, vy: 0, dir: side === 0 ? 1 : -1, hp: 100, energy: 50,
    motion: 0, crouch: false, guard: false, stagger: 0, knockdown: 0, dodge: 0, dodgeDir: 0,
    recoil: 0, move: null, buffer: [], combo: 0, comboUntil: 0,
  }
}

export class Combat {
  frame = 0
  round = 1
  clock = ROUND_FRAMES
  phase: Phase = 'ready'
  phaseFrames = 108
  wins: [number, number] = [0, 0]
  fighters: [Fighter, Fighter]
  roundWinner: 0 | 1 | null = null
  events: Hit[] = []
  practiceGuard = false

  constructor(player: FighterId, readonly mode: Mode) {
    this.fighters = [fighter(player, 0), fighter(player === 'rama' ? 'ravana' : 'rama', 1)]
    if (mode === 'practice') {
      this.phase = 'active'
      this.fighters[0].energy = 100
    }
  }

  step(player: Input = {}, opponent: Input = {}) {
    this.events.length = 0
    this.frame++
    if (this.phase === 'finished') return
    if (this.phase !== 'active') {
      if (--this.phaseFrames > 0) return
      if (this.phase === 'ready') {
        this.phase = 'active'
        return
      }
      if (this.wins.some(wins => wins >= 2) || this.round >= 3 && this.wins[0] !== this.wins[1]) {
        this.phase = 'finished'
        return
      }
      this.resetRound()
      return
    }

    const [first, second] = this.fighters
    if (!first.move && !first.dodge) first.dir = first.x <= second.x ? 1 : -1
    if (!second.move && !second.dodge) second.dir = first.x <= second.x ? -1 : 1
    this.advance(first, player)
    this.advance(second, this.mode === 'practice' ? { block: this.practiceGuard } : opponent)
    this.separate()

    const contacts = [this.contact(0), this.contact(1)]
    for (const hit of contacts) if (hit) this.resolve(hit)
    if (this.mode === 'practice') {
      first.hp = 100
      first.energy = 100
      if (!second.stagger && !second.knockdown) second.hp = Math.min(100, second.hp + .6)
      return
    }
    if (this.clock > 0) this.clock--
    if (first.hp <= 0 || second.hp <= 0 || this.clock === 0 && first.hp !== second.hp) {
      this.roundWinner = first.hp === second.hp ? null : first.hp > second.hp ? 0 : 1
      if (this.roundWinner !== null) this.wins[this.roundWinner]++
      this.phase = 'round-over'
      this.phaseFrames = 130
    }
  }

  private resetRound() {
    this.fighters = [fighter(this.fighters[0].id, 0), fighter(this.fighters[1].id, 1)]
    this.round++
    this.clock = ROUND_FRAMES
    this.roundWinner = null
    this.phase = 'ready'
    this.phaseFrames = 108
  }

  private advance(f: Fighter, input: Input) {
    if (this.frame > f.comboUntil) f.combo = 0
    f.motion = 0
    f.guard = false
    f.crouch = false
    f.energy = Math.min(100, f.energy + .075)
    f.buffer = f.buffer.filter(entry => entry.expires >= this.frame)
    for (const button of input.presses ?? []) {
      const kind = input.crouch && button === 'kick' ? 'heavy' : button
      if (f.buffer.length < 4) f.buffer.push({ kind, expires: this.frame + BUFFER })
    }
    f.x = clamp(f.x + f.recoil / HZ, -STAGE_EDGE, STAGE_EDGE)
    f.recoil *= .87
    if (f.y > 0 || f.vy > 0) {
      f.y = Math.max(0, f.y + f.vy / HZ)
      f.vy = f.y > 0 ? f.vy - GRAVITY / HZ : 0
    }
    if (f.knockdown > 0) f.knockdown--
    if (f.stagger > 0) f.stagger--
    if (f.stagger || f.knockdown) return
    if (f.dodge > 0) {
      f.dodge--
      f.x = clamp(f.x + f.dodgeDir * 5.8 / HZ, -STAGE_EDGE, STAGE_EDGE)
      return
    }

    const character = roster[f.id]
    if (f.move) {
      f.move.frame++
      const attack = character.attacks[f.move.kind]
      if (f.move.frame >= attack.startup + attack.active + attack.recovery) f.move = null
    }
    if (f.buffer.length) {
      const { kind } = f.buffer[0]
      const attack = f.move && character.attacks[f.move.kind]
      const canChain = kind !== 'dodge' && f.move?.confirmed && attack &&
        f.move.frame >= attack.startup + attack.active && attack.chain?.includes(kind)
      if (!f.move || canChain) {
        f.buffer.shift()
        if (kind === 'dodge') {
          if (!f.y) {
            f.dodge = 14
            f.dodgeDir = Math.sign(input.move || -f.dir)
            return
          }
        } else {
          const cost = character.attacks[kind].cost ?? 0
          if (f.energy >= cost && (!f.y || kind === 'kick' || kind === 'punch')) {
            f.energy -= cost
            f.move = { kind, frame: 0, contacted: false, confirmed: false }
          }
        }
      }
    }
    if (f.move) return
    const grounded = f.y === 0
    f.guard = Boolean(input.block && grounded)
    f.crouch = Boolean(input.crouch && grounded)
    if (input.jump && grounded && !f.guard && !f.crouch) {
      f.vy = 6.2
      f.y = f.vy / HZ
    }
    if (!f.crouch) {
      f.motion = clamp(input.move ?? 0, -1, 1) * (f.guard ? .28 : 1)
      f.x = clamp(f.x + f.motion * character.speed / HZ, -STAGE_EDGE, STAGE_EDGE)
    }
  }

  private separate() {
    const [a, b] = this.fighters
    if (Math.abs(a.y - b.y) > .89 || a.dodge || b.dodge) return
    const dir = a.x <= b.x ? 1 : -1
    const gap = .82 - Math.abs(a.x - b.x)
    if (gap <= 0) return
    a.x = clamp(a.x - dir * gap / 2, -STAGE_EDGE, STAGE_EDGE)
    b.x = clamp(a.x + dir * gap / 2, -STAGE_EDGE, STAGE_EDGE)
    a.x = clamp(b.x - dir * .82, -STAGE_EDGE, STAGE_EDGE)
    b.x = clamp(a.x + dir * .82, -STAGE_EDGE, STAGE_EDGE)
  }

  private contact(side: 0 | 1) {
    const from = this.fighters[side]
    const to = this.fighters[side === 0 ? 1 : 0]
    const move = from.move
    if (!move || move.contacted || to.knockdown > 16 || to.dodge > 4) return
    const attack = roster[from.id].attacks[move.kind]
    if (move.frame < attack.startup || move.frame >= attack.startup + attack.active) return
    const offset = (to.x - from.x) * from.dir
    const tipY = from.y + { high: 1.49, mid: 1.03, low: .27 }[attack.height]
    const targetTop = to.crouch ? 1.07 : 1.94
    if (offset < 0 || offset > attack.reach || tipY > to.y + targetTop || tipY < to.y + .05) return
    const blocked = to.guard && to.dir !== from.dir && (attack.height === 'low' ? to.crouch : !to.crouch || attack.height === 'mid')
    move.contacted = true
    move.confirmed = !blocked
    return { side, from, to, attack, blocked, kind: move.kind, direction: from.dir, tipY }
  }

  private resolve(hit: NonNullable<ReturnType<Combat['contact']>>) {
    const { side, from, to, attack, blocked, kind, direction, tipY } = hit
    const damage = blocked ? (kind === 'special' ? 3 : 0) : attack.damage
    to.hp = Math.max(0, to.hp - damage)
    to.stagger = blocked ? 10 : attack.stun
    to.recoil = attack.push * direction * (blocked ? 1.7 : 4.8) / roster[to.id].weight
    to.move = null
    if (!blocked) {
      to.knockdown = attack.knockdown || !to.hp ? Math.max(36, attack.stun) : 0
      from.combo++
      from.comboUntil = this.frame + attack.stun + 9
    }
    from.energy = Math.min(100, from.energy + (blocked ? 3 : 9))
    to.energy = Math.min(100, to.energy + (blocked ? 7 : 4))
    this.events.push({ type: blocked ? 'block' : 'hit', attacker: side, strike: kind, x: to.x - .25 * direction, y: tipY, damage })
  }
}
