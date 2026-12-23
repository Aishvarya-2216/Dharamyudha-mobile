import { attackData, type AttackStyle, type Fighter } from './combat'

const clips: Record<AttackStyle, string> = {
  cross: 'Jab Cross Combination', hook: 'Hook', uppercut: 'Surprise Uppercut',
  roundhouse: 'Roundhouse Kick', stepKick: 'Mma Kick', highKick: 'Martelo 2',
}
const timing: Record<string, readonly [number, number, number]> = {
  'Lead Jab': [.06, .28, .74], 'Hook': [.15, .42, .80], 'Surprise Uppercut': [.14, .35, .74],
  'Mma Kick': [.08, .41, .85], 'Leg Sweep': [.08, .45, .88], 'Roundhouse Kick': [.10, .44, .88],
  'Martelo 2': [.04, .38, .88], 'Standing Draw Arrow': [0, .96, 1],
  'Great Sword Casting': [.04, .49, .96], 'Jab Cross Combination': [.245, .333, .57],
}

export function attackPose(fighter: Fighter) {
  const move = fighter.move
  if (!move) return null
  const attack = attackData(fighter.id, move.kind, 'lanka', move.style)
  const clip = move.style ? clips[move.style] : move.kind === 'special'
    ? fighter.id === 'rama' ? 'Standing Draw Arrow' : 'Great Sword Casting'
    : move.kind === 'heavy' ? 'Leg Sweep' : move.kind === 'kick' ? 'Mma Kick' : 'Lead Jab'
  const [start, contact, end] = timing[clip]
  let progress = move.frame <= attack.startup
    ? start + (contact - start) * move.frame / attack.startup
    : contact + (end - contact) * (move.frame - attack.startup) / (attack.active + attack.recovery)
  if (clip === 'Great Sword Casting' && move.frame > attack.startup) {
    const after = move.frame - attack.startup
    progress = after <= attack.active ? contact + .026 * after / attack.active
      : contact + .026 + (end - contact - .026) * (after - attack.active) / attack.recovery
  }
  return { clip, progress: Math.min(.999, progress) }
}

/** Present charge, release and recoil at least once when catching up after a render stall. */
export function ultimatePresentationBoundary(fighter: Fighter) {
  const move = fighter.move
  if (move?.kind !== 'special') return false
  const attack = attackData(fighter.id, 'special', 'lanka')
  return move.frame === 0 || move.frame === Math.floor(attack.startup * .55) ||
    move.frame === attack.startup - 1 || move.frame === attack.startup || move.frame === attack.startup + attack.active
}
