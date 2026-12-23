import poses from './assets/collision-poses.json'
import { attackPose } from './attack-pose'
import type { Fighter } from './combat'

type Point = [number, number]
const library = poses.library as Record<string, Record<string, number[][][]>>
function sample(fighter: Fighter, clip: string, progress: number): Point[] {
  const frames = library[fighter.id][clip] ?? library[fighter.id]['Fighting Idle']
  const at = Math.max(0, Math.min(60, progress * 60)), index = Math.floor(at), blend = at - index
  const yaw = fighter.dir * (fighter.id === 'rama' ? 1.16 : 1.04)
  return frames[index].map((a, i) => {
    const b = frames[Math.min(60, index + 1)][i]
    const [x, y, z] = a.map((v, k) => v + (b[k] - v) * blend)
    return [fighter.x + x * Math.cos(yaw) + z * Math.sin(yaw), fighter.y + y]
  })
}
const distance = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1])
function pointSegment(p: Point, a: Point, b: Point) {
  const x = b[0] - a[0], y = b[1] - a[1]
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * x + (p[1] - a[1]) * y) / (x * x + y * y || 1)))
  return distance(p, [a[0] + t * x, a[1] + t * y])
}
function segmentDistance(a: Point, b: Point, c: Point, d: Point) {
  const cross = (p: Point, q: Point, r: Point) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])
  const abC = cross(a, b, c), abD = cross(a, b, d), cdA = cross(c, d, a), cdB = cross(c, d, b)
  if (abC * abD < 0 && cdA * cdB < 0) return 0
  return Math.min(pointSegment(a, c, d), pointSegment(b, c, d), pointSegment(c, a, b), pointSegment(d, a, b))
}

/** Deterministic authored-pose capsules, independent of render rate and Babylon animation callbacks. */
export function skeletalContact(from: Fighter, to: Fighter, trainingTarget = false): Point | null {
  const pose = attackPose(from)
  if (!pose || !from.move) return null
  const current = sample(from, pose.clip, pose.progress)
  const previousPose = attackPose({ ...from, move: { ...from.move, frame: Math.max(0, from.move.frame - 1) } })!
  const previous = sample(from, previousPose.clip, previousPose.progress)
  const defending = attackPose(to)
  const hurt = sample(to, defending?.clip ?? (to.crouch ? 'Crouch Idle' : to.guard ? 'Standing Block Start' : 'Fighting Idle'), defending?.progress ?? .3)
  const capsules: [Point, Point, number][] = trainingTarget
    ? [[[to.x, to.y + .25], [to.x, to.y + 1.5], .3]]
    : [[hurt[2], hurt[2], .20], [hurt[0], hurt[1], .26], [hurt[0], hurt[5], .17], [hurt[0], hurt[6], .17]]
  const sword = from.move.kind === 'special' && from.id === 'ravana'
  const striking = sword ? [9] : from.move.kind === 'punch' ? [3, 4] : [5, 6, 7, 8]
  for (const joint of striking) {
    const point = current[joint]
    const start = sword ? current[4] : previous[joint]
    for (const [a, b, radius] of capsules) {
      if (segmentDistance(start, point, a, b) <= radius + (sword ? .09 : .14)) return point
    }
  }
  return null
}

/** CPU spacing uses the same authored strike extent, with a small safety margin. */
export function authoredReach(fighter: Fighter, kind: 'punch' | 'kick', startup: number) {
  const placed: Fighter = { ...fighter, x: 0, y: 0, dir: 1,
    move: { kind, frame: startup, contacted: false, confirmed: false } }
  const pose = attackPose(placed)!
  const points = sample(placed, pose.clip, pose.progress)
  const indices = kind === 'punch' ? [3, 4] : [5, 6, 7, 8]
  return Math.max(...indices.map(index => points[index][0])) + .32
}
