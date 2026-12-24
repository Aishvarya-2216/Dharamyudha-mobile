import { skeletalContact } from './collision'
import { roster, type Attack, type Button, type FighterId, type Strike } from './roster'

export const HZ = 60
export const LANKA_ULTIMATE_COST = 100
export type CombatRules = 'prototype' | 'lanka'
export type AttackStyle = 'cross' | 'hook' | 'uppercut' | 'roundhouse' | 'stepKick' | 'highKick'
type AttackPress = { button: Button; move: number; vertical: -1 | 0 | 1 }
const lankaUltimates: Record<FighterId, Attack> = {
  rama: { ...roster.rama.attacks.special, startup: 46, active: 1, recovery: 30 },
  ravana: { ...roster.ravana.attacks.special, startup: 44, active: 4, recovery: 44, reach: 1.83 },
}

const ramaStyles: Record<AttackStyle, Partial<Attack> & { travel: number }> = {
  cross: { startup: 9, recovery: 14, reach: 1.24, damage: 8, travel: .32 },
  hook: { startup: 10, recovery: 17, reach: 1.13, damage: 8, travel: -.12 },
  uppercut: { startup: 12, recovery: 18, height: 'high', reach: 1.10, damage: 9, travel: .10 },
  roundhouse: { startup: 15, recovery: 22, reach: 1.58, damage: 12, travel: .34 },
  stepKick: { startup: 12, recovery: 20, reach: 1.46, damage: 9, travel: -.12 },
  highKick: { startup: 14, recovery: 22, height: 'high', reach: 1.39, damage: 12, travel: .10 },
}

export function attackData(id: FighterId, kind: Strike, rules: CombatRules, style?: AttackStyle): Attack {
  if (rules === 'lanka' && kind === 'special') return lankaUltimates[id]
  const base = roster[id].attacks[kind]
  if (rules !== 'lanka' || !style) return base
  const variant = ramaStyles[style]
  return { ...base, ...variant, damage: (variant.damage ?? roster.rama.attacks[kind].damage) + base.damage - roster.rama.attacks[kind].damage }
}
export const STAGE_EDGE = 5.5
const ROUND_FRAMES = 60 * HZ
const BUFFER = 15
const GRAVITY = 19
export const ROLL_DURATION_FRAMES = 72
const ROLL_COOLDOWN = 108
const ROLL_DISTANCE = 2.35
const ROLL_INVULNERABLE_START = 8
const ROLL_INVULNERABLE_END = 54
const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n))
export interface Input {
  move?: number
  jump?: boolean
  crouch?: boolean
  block?: boolean
  roll?: -1 | 1
  presses?: readonly (Button | AttackPress)[]
}
export interface Roll {
  direction: -1 | 1
  frame: number
  origin: number
  crossing: boolean
}
interface Move {
  kind: Strike
  style?: AttackStyle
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
  jumpHeld: boolean
  jumpBuffer: number
  crouch: boolean
  guard: boolean
  stagger: number
  reaction: 'body' | 'head' | 'block'
  reactionSerial: number
  knockdown: number
  dodge: number
  dodgeDir: number
  roll: Roll | null
  rollCooldown: number
  rollInputHeld: boolean
  jumpCrossing: boolean
  crossingGrace: number
  recoil: number
  move: Move | null
  buffer: { kind: Strike | 'dodge'; style?: AttackStyle; expires: number }[]
  combo: number
  comboUntil: number
}
export interface Arrow {
  attacker: 0 | 1
  x: number
  y: number
  direction: 1 | -1
  remaining: number
}

interface Contact {
  side: 0 | 1
  from: Fighter
  to: Fighter
  attack: Attack
  blocked: boolean
  kind: Strike
  direction: 1 | -1
  tipY: number
}

export interface Hit {
  type: 'hit' | 'block'
  attacker: 0 | 1
  strike: Strike
  x: number
  y: number
  damage: number
  interruptedUltimate?: FighterId
}
export type Mode = 'fight' | 'practice' | 'story'
export type Phase = 'ready' | 'active' | 'round-over' | 'finished'

function fighter(id: FighterId, side: 0 | 1): Fighter {
  return {
    id, x: side === 0 ? -1 : 1, y: 0, vy: 0, dir: side === 0 ? 1 : -1, hp: 100, energy: 50,
    motion: 0, jumpHeld: false, jumpBuffer: 0, crouch: false, guard: false, stagger: 0, reaction: 'body', reactionSerial: 0, knockdown: 0, dodge: 0, dodgeDir: 0,
    roll: null, rollCooldown: 0, rollInputHeld: false, jumpCrossing: false, crossingGrace: 0,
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
  arrow: Arrow | null = null
  practiceGuard = false

  constructor(player: FighterId, readonly mode: Mode, readonly rules: CombatRules = 'prototype', readonly roundSeconds = rules === 'lanka' ? 90 : 60) {
    this.clock = roundSeconds * HZ
    this.fighters = this.startingFighters(player)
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
    const before = first.x
    const opponentBefore = second.x
    if (!first.move && !first.dodge) first.dir = first.x <= second.x ? 1 : -1
    if (!second.move && !second.dodge) second.dir = first.x <= second.x ? -1 : 1
    this.advance(first, player, second.x)
    this.advance(second, this.mode === 'practice' ? { block: this.practiceGuard } : opponent, first.x)
    if (this.rules === 'lanka' && this.mode === 'practice') {
      // A planted training target must absorb approach instead of being pushed along the lane.
      if (first.y <= .89 && Math.abs(first.x - second.x) < .82 &&
        !first.roll?.crossing && !first.jumpCrossing && !first.crossingGrace) {
        first.x = clamp(second.x + (before <= second.x ? -.82 : .82), -STAGE_EDGE, STAGE_EDGE)
      }
      if (Math.abs(first.x - before) < .0001) first.motion = 0
    } else this.separate(this.rules === 'lanka' ? [before, opponentBefore] : undefined)

    const arrowContact = this.stepBrahmastra()
    const contacts = [this.contact(0), this.contact(1), arrowContact]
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
      this.phaseFrames = this.rules === 'lanka' ? 330 : 130
      this.arrow = null
    }
  }

  ultimateCost(id: FighterId) {
    return this.rules === 'lanka' ? LANKA_ULTIMATE_COST : roster[id].attacks.special.cost ?? 0
  }

  private startingFighters(player: FighterId): [Fighter, Fighter] {
    const first = fighter(player, 0)
    const second = fighter(player === 'rama' ? 'ravana' : 'rama', 1)
    if (this.rules === 'lanka') first.energy = second.energy = 0
    return [first, second]
  }

  private resetRound() {
    const [playerEnergy, opponentEnergy] = this.fighters.map(fighter => fighter.energy)
    this.fighters = this.startingFighters(this.fighters[0].id)
    if (this.rules === 'lanka') {
      this.fighters[0].energy = playerEnergy
      this.fighters[1].energy = opponentEnergy
    }
    this.round++
    this.clock = this.roundSeconds * HZ
    this.roundWinner = null
    this.phase = 'ready'
    this.phaseFrames = 108
  }

  private advance(f: Fighter, input: Input, opponentX: number) {
    if (this.frame > f.comboUntil) f.combo = 0
    f.energy = Math.min(100, f.energy + .075)
    f.rollCooldown = Math.max(0, f.rollCooldown - 1)
    f.crossingGrace = Math.max(0, f.crossingGrace - 1)
    f.motion = 0
    f.guard = false
    f.crouch = false
    const rollRequested = Boolean(input.roll && !f.rollInputHeld)
    f.rollInputHeld = Boolean(input.roll)
    if (f.roll) {
      const roll = f.roll
      const previousX = f.x
      roll.frame++
      const progress = clamp((roll.frame - 6) / (58 - 6), 0, 1)
      const eased = progress * progress * (3 - 2 * progress)
      f.x = clamp(roll.origin + roll.direction * ROLL_DISTANCE * eased, -STAGE_EDGE, STAGE_EDGE)
      f.motion = Math.sign(f.x - previousX) * Math.min(1, Math.abs(f.x - previousX) * HZ / roster[f.id].speed)
      if (roll.frame >= ROLL_DURATION_FRAMES) {
        f.roll = null
        if (roll.crossing) f.crossingGrace = 12
      }
      return
    }
    if (this.rules === 'lanka' && rollRequested && input.roll && f.rollCooldown === 0 &&
      !f.move && !f.stagger && !f.knockdown && !f.y) {
      const direction = input.roll
      const distanceToOpponent = Math.abs(opponentX - f.x)
      const crossing = direction * (opponentX - f.x) > 0 && distanceToOpponent <= ROLL_DISTANCE + .82
      f.roll = { direction, frame: 0, origin: f.x, crossing }
      f.rollCooldown = ROLL_COOLDOWN
      f.jumpBuffer = 0
      f.jumpHeld = false
      f.buffer = []
      return
    }
    if (this.rules === 'lanka') {
      f.jumpBuffer = input.jump && !f.jumpHeld && !f.y && !f.move ? 4 : Math.max(0, f.jumpBuffer - 1)
      f.jumpHeld = Boolean(input.jump)
    }
    const jump = this.rules === 'lanka' ? f.jumpBuffer === 1 : input.jump
    f.buffer = f.buffer.filter(entry => entry.expires >= this.frame)
    for (const press of input.presses ?? []) {
      const { button, move, vertical } = typeof press === 'string'
        ? { button: press, move: input.move ?? 0, vertical: input.crouch ? -1 : input.jump ? 1 : 0 } : press
      if (this.rules === 'lanka' && (button === 'weapon' || button === 'dodge')) continue
      const kind = vertical < 0 && button === 'kick' ? 'heavy' : button
      const toward = move * f.dir
      let style: AttackStyle | undefined
      if (this.rules === 'lanka' && !f.y) {
        if (kind === 'punch') style = vertical > 0 ? 'uppercut' : toward > .35 ? 'cross' : toward < -.35 ? 'hook' : undefined
        if (kind === 'kick') style = vertical > 0 ? 'highKick' : toward > .35 ? 'roundhouse' : toward < -.35 ? 'stepKick' : undefined
      }
      const lifetime = this.rules === 'lanka' && kind === 'special' ? 45 : BUFFER
      if (f.buffer.length < 4) f.buffer.push({ kind, style, expires: this.frame + lifetime })
    }
    f.x = clamp(f.x + f.recoil / HZ, -STAGE_EDGE, STAGE_EDGE)
    f.recoil *= .87
    if (f.y > 0 || f.vy > 0) {
      f.y = Math.max(0, f.y + f.vy / HZ)
      f.vy = f.y > 0 ? f.vy - GRAVITY / HZ : 0
      if (!f.y && f.jumpCrossing) {
        f.jumpCrossing = false
        f.crossingGrace = 10
      }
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
      const attack = attackData(f.id, f.move.kind, this.rules, f.move.style)
      if (f.move.style && f.move.frame <= attack.startup) {
        f.x = clamp(f.x + f.dir * ramaStyles[f.move.style].travel / attack.startup, -STAGE_EDGE, STAGE_EDGE)
      }
      if (f.move.frame >= attack.startup + attack.active + attack.recovery) f.move = null
    }
    if (f.buffer.length) {
      const { kind, style } = f.buffer[0]
      const attack = f.move && attackData(f.id, f.move.kind, this.rules, f.move.style)
      const jabFollowup = this.rules === 'lanka' && kind === 'punch' &&
        f.move?.kind === 'punch' && !f.move.style
      const canChain = kind !== 'dodge' && f.move?.confirmed && attack &&
        f.move.frame >= attack.startup + attack.active && (jabFollowup || attack.chain?.includes(kind))
      if (!f.move || canChain) {
        f.buffer.shift()
        if (kind === 'dodge') {
          if (!f.y) {
            f.dodge = 14
            f.dodgeDir = Math.sign(input.move || -f.dir)
            return
          }
        } else {
          const cost = kind === 'special' ? this.ultimateCost(f.id) : character.attacks[kind].cost ?? 0
          if (f.energy >= cost && (!f.y || kind === 'kick' || kind === 'punch')) {
            f.jumpBuffer = 0
            f.energy -= cost
            f.move = { kind, style: style ?? (jabFollowup ? 'cross' : undefined), frame: 0, contacted: false, confirmed: false }
          }
        }
      }
    }
    if (f.move) return
    const grounded = f.y === 0
    const movement = clamp(input.move ?? 0, -1, 1)
    const retreating = this.rules === 'lanka' && movement * f.dir < -.18
    f.guard = grounded && (Boolean(input.block) || retreating)
    f.crouch = Boolean(input.crouch && grounded)
    if (jump && grounded && !f.guard && !f.crouch) {
      f.vy = 6.2
      f.y = f.vy / HZ
      const direction = Math.sign(input.move ?? 0)
      f.jumpCrossing = Boolean(direction && direction * (opponentX - f.x) > 0 && Math.abs(opponentX - f.x) <= 2.65)
    }
    if (!f.crouch) {
      f.motion = movement * (f.guard ? this.rules === 'lanka' ? .63 : .28 : 1)
      const speed = this.rules === 'lanka' && f.id === 'rama' ? 2.6 : character.speed
      f.x = clamp(f.x + f.motion * speed / HZ, -STAGE_EDGE, STAGE_EDGE)
    }
  }

  private separate(before?: readonly [number, number]) {
    const [a, b] = this.fighters
    if (a.roll?.crossing || b.roll?.crossing || a.jumpCrossing || b.jumpCrossing || a.crossingGrace || b.crossingGrace) return
    if (Math.abs(a.y - b.y) > .89 || a.dodge || b.dodge) return
    const dir = (before ? before[0] <= before[1] : a.x <= b.x) ? 1 : -1
    const gap = .82 - (b.x - a.x) * dir
    if (gap <= 0) return
    const firstApproach = before ? Math.max(0, (a.x - before[0]) * dir) : 0
    const secondApproach = before ? Math.max(0, (before[1] - b.x) * dir) : 0
    const toward = firstApproach + secondApproach
    const firstShare = toward ? firstApproach / toward : .5
    a.x = clamp(a.x - dir * gap * firstShare, -STAGE_EDGE, STAGE_EDGE)
    b.x = clamp(b.x + dir * gap * (1 - firstShare), -STAGE_EDGE, STAGE_EDGE)
    a.x = clamp(b.x - dir * .82, -STAGE_EDGE, STAGE_EDGE)
    b.x = clamp(a.x + dir * .82, -STAGE_EDGE, STAGE_EDGE)
    if (before) {
      if (Math.abs(a.x - before[0]) < .0001) a.motion = 0
      if (Math.abs(b.x - before[1]) < .0001) b.motion = 0
    }
  }

  private stepBrahmastra(): Contact | null {
    if (this.rules !== 'lanka') return null
    if (!this.arrow) {
      const side = this.fighters[0].id === 'rama' ? 0 : 1
      const from = this.fighters[side]
      const attack = lankaUltimates.rama
      if (from.move?.kind !== 'special' || from.move.frame !== attack.startup) return null
      this.arrow = {
        attacker: side, x: from.x + .32 * from.dir, y: from.y + 1.03,
        direction: from.dir, remaining: attack.reach - .32,
      }
      return null
    }
    const arrow = this.arrow
    const from = this.fighters[arrow.attacker]
    const to = this.fighters[arrow.attacker === 0 ? 1 : 0]
    const step = Math.min(21 / HZ, arrow.remaining)
    const distance = (to.x - arrow.x) * arrow.direction
    const inHeight = arrow.y >= to.y + .05 && arrow.y <= to.y + (to.crouch ? 1.07 : 1.94)
    if (distance >= -.32 && distance <= step + .32 && inHeight && to.knockdown <= 16 && to.dodge <= 4 && !this.rollEvading(to)) {
      this.arrow = null
      if (from.move?.kind === 'special') from.move.confirmed = !(to.guard && to.dir !== arrow.direction)
      return {
        side: arrow.attacker, from, to, attack: lankaUltimates.rama,
        blocked: to.guard && to.dir !== arrow.direction,
        kind: 'special', direction: arrow.direction, tipY: arrow.y,
      }
    }
    arrow.x += step * arrow.direction
    arrow.remaining -= step
    if (arrow.remaining <= 0 || Math.abs(arrow.x) > STAGE_EDGE + 1) this.arrow = null
    return null
  }

  private contact(side: 0 | 1): Contact | null {
    const from = this.fighters[side]
    const to = this.fighters[side === 0 ? 1 : 0]
    const move = from.move
    if (!move || move.contacted || from.roll || this.rollEvading(to) || to.knockdown > 16 || to.dodge > 4) return null
    if (this.rules === 'lanka' && from.id === 'rama' && move.kind === 'special') return null
    const attack = attackData(from.id, move.kind, this.rules, move.style)
    if (move.frame < attack.startup || move.frame >= attack.startup + attack.active) return null
    const offset = (to.x - from.x) * from.dir
    let tipY = from.y + { high: 1.49, mid: 1.03, low: .27 }[attack.height]
    const targetTop = to.crouch ? 1.07 : 1.94
    if (offset < 0 || offset > attack.reach || tipY > to.y + targetTop || tipY < to.y + .05) return null
    if (this.rules === 'lanka') {
      const point = skeletalContact(from, to, this.mode === 'practice' && side === 0)
      if (!point) return null
      tipY = point[1]
    }
    const blocked = to.guard && to.dir !== from.dir && (attack.height === 'low' ? to.crouch : !to.crouch || attack.height === 'mid')
    move.contacted = true
    move.confirmed = !blocked
    return { side, from, to, attack, blocked, kind: move.kind, direction: from.dir, tipY }
  }

  private resolve(hit: Contact) {
    const { side, from, to, attack, blocked, kind, direction, tipY } = hit
    const damage = blocked ? (kind === 'special' ? 3 : 0) : attack.damage
    to.hp = Math.max(0, to.hp - damage)
    const casting = to.move?.kind === 'special' ? to.move : null
    const ultimate = casting && attackData(to.id, 'special', this.rules)
    const armored = Boolean(this.rules === 'lanka' && to.hp > 0 && casting && ultimate &&
      casting.frame >= 6 && casting.frame < ultimate.startup + ultimate.active && kind !== 'special' && attack.height !== 'low')
    const interruptedUltimate = casting && !armored ? to.id : undefined
    to.stagger = armored ? 0 : blocked ? 10 : attack.stun
    if (to.roll && !this.rollEvading(to)) to.roll = null
    to.reaction = blocked ? 'block' : attack.height === 'high' ? 'head' : 'body'
    if (!armored) to.reactionSerial++
    const plantedTarget = this.rules === 'lanka' && this.mode === 'practice' && side === 0
    to.recoil = plantedTarget ? 0 : attack.push * direction * (blocked ? 1.7 : 4.8) / roster[to.id].weight
    if (!armored) to.move = null
    if (!blocked) {
      to.knockdown = !armored && (attack.knockdown || !to.hp) ? Math.max(this.rules === 'lanka' ? 84 : 36, attack.stun) : 0
      from.combo++
      from.comboUntil = this.frame + attack.stun + 9
    }
    from.energy = Math.min(100, from.energy + (blocked ? 3 : 9))
    to.energy = Math.min(100, to.energy + (blocked ? 7 : 4))
    this.events.push({ type: blocked ? 'block' : 'hit', attacker: side, strike: kind, x: to.x - .25 * direction, y: tipY, damage, interruptedUltimate })
  }

  private rollEvading(fighter: Fighter) {
    return Boolean(fighter.roll && fighter.roll.frame >= ROLL_INVULNERABLE_START &&
      fighter.roll.frame <= ROLL_INVULNERABLE_END)
  }
}
