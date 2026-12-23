import type { AnimationGroup } from '@babylonjs/core/Animations/animationGroup'
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector'
import { ImportMeshAsync } from '@babylonjs/core/Loading/sceneLoader'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'
import { GLTFLoaderAnimationStartMode } from '@babylonjs/loaders/glTF/glTFFileLoader'
import '@babylonjs/loaders/glTF/2.0/Extensions/KHR_materials_specular'
import { attackData, type Arrow, type AttackStyle, type Fighter } from './combat'
import { lankaRoot } from './lanka-arena'

export const suppliedRamaFile = 'Rama_Kodanda_Arrow_Mobile.glb'
type Playback = { group: AnimationGroup; frame: number }
const smooth = (x: number) => x * x * (3 - 2 * x)
const directionalClips: Record<AttackStyle, string> = {
  cross: 'Cross Punch', hook: 'Hook', uppercut: 'Surprise Uppercut',
  roundhouse: 'Roundhouse Kick', stepKick: 'Mma Kick', highKick: 'Martelo 2',
}
// The midpoint is the sampled hand or foot contact in the source clip.
const strikeTiming: Record<string, readonly [number, number, number]> = {
  'Lead Jab': [.06, .28, .74], 'Cross Punch': [.12, .57, .89], 'Hook': [.15, .42, .80],
  'Surprise Uppercut': [.14, .35, .74], 'Mma Kick': [.08, .41, .85], 'Leg Sweep': [.08, .48, .88],
  'Roundhouse Kick': [.10, .44, .88], 'Martelo 2': [.04, .38, .88], 'Standing Draw Arrow': [0, .96, 1],
}

export class LankaFighter {
  readonly root: TransformNode
  private readonly weapon: TransformNode
  private readonly hand: TransformNode
  private readonly mounted: TransformNode
  private readonly arrowClone?: TransformNode
  private readonly strings: TransformNode[]
  private readonly groups: Map<string, AnimationGroup>
  private playback?: Playback
  private previous?: Playback
  private elapsed = 0
  private mix = 1
  private facing = 0
  private stablePose = 'Fighting Idle'
  private lastFighter?: Fighter
  private lastX = 0
  private gait = 0
  private recoil = 0
  private ultimate = false

  private constructor(scene: Scene, root: TransformNode, animationGroups: AnimationGroup[],
    nodes: TransformNode[]) {
    this.root = root
    this.groups = new Map(animationGroups.map(group => [group.name, group]))
    const find = (name: string) => {
      const node = nodes.find(item => item.name === name)
      if (!node) throw new Error(`Rama is missing ${name}`)
      return node
    }
    this.weapon = find('Kodanda_Bow_Socket')
    this.weapon.setEnabled(false)
    this.strings = [find('Kodanda_String_Upper'), find('Kodanda_String_Lower')]
    this.hand = find('mixamorig:RightHand')
    const arrow = find('Kodanda_Arrow_Pose')
    this.mounted = find('Kodanda_Arrow_Visibility')
    this.arrowClone = arrow.clone('Brahmastra projectile', null) ?? undefined
    if (this.arrowClone) {
      this.arrowClone.parent = null
      const visibility = this.arrowClone.getChildren()[0]
      if (visibility instanceof TransformNode) visibility.scaling.setAll(1)
      this.arrowClone.setEnabled(false)
    }
    keepRamaAnimationsInPlace(animationGroups)
    scene.onAfterAnimationsObservable.add(() => this.applyWeaponPose())
  }

  static async load(scene: Scene) {
    const result = await ImportMeshAsync(new URL(suppliedRamaFile, lankaRoot).href, scene, {
      pluginOptions: { gltf: { animationStartMode: GLTFLoaderAnimationStartMode.NONE } },
    })
    const root = new TransformNode('Rama combat placement', scene)
    for (const node of [...result.meshes, ...result.transformNodes]) if (!node.parent) node.parent = root
    const actor = new LankaFighter(scene, root, result.animationGroups, [...result.meshes, ...result.transformNodes])
    const required = ['Fighting Idle', 'Lead Jab', 'Cross Punch', 'Mma Kick', 'Leg Sweep', 'Standing Walk Forward',
      'Standing Walk Back', 'Standing Run Forward', 'Standing Block Start', 'Livershot Knockdown',
      'Standing Draw Arrow', ...Object.values(directionalClips)]
    for (const name of required) if (!actor.groups.has(name)) throw new Error(`Missing supplied Rama clip: ${name}`)
    return actor
  }

  draw(fighter: Fighter, delta: number, arrow: Arrow | null, won: boolean) {
    const travel = this.lastFighter === fighter ? Math.abs(fighter.x - this.lastX) : 0
    this.lastFighter = fighter
    this.lastX = fighter.x
    this.root.position.set(fighter.x, fighter.y, 0)
    const targetYaw = fighter.dir * 1.20
    if (delta === 0 || Math.abs(targetYaw - this.facing) > 2) this.facing = targetYaw
    else this.facing += (targetYaw - this.facing) * Math.min(1, delta * 15)
    this.root.rotation.y = this.facing
    const move = fighter.move
    const attack = move && attackData(fighter.id, move.kind, 'lanka', move.style)
    this.ultimate = move?.kind === 'special'
    this.recoil = this.ultimate && move && attack
      ? Math.max(0, move.frame - attack.startup + 1) : 0
    const releasing = this.ultimate && this.recoil >= 10
    this.weapon.setEnabled(this.ultimate && this.recoil < 16)
    this.mounted.setEnabled(this.ultimate && !this.recoil)
    for (const string of this.strings) string.setEnabled(this.ultimate && this.recoil < 16)

    this.arrowClone?.setEnabled(Boolean(arrow))
    if (this.arrowClone && arrow) {
      this.arrowClone.position.set(arrow.x, arrow.y, .12)
      this.arrowClone.rotationQuaternion = Quaternion.RotationYawPitchRoll(arrow.direction === 1 ? 0 : Math.PI, 0, 0)
    }

    const name = fighter.hp <= 0 ? 'Defeat' : won ? 'Golf Putt Victory' :
      fighter.knockdown ? 'Livershot Knockdown' :
      fighter.stagger ? 'Standing Block Start' :
      move?.style ? directionalClips[move.style] :
      move?.kind === 'special' ? (releasing ? 'Fighting Idle' : 'Standing Draw Arrow') :
      move?.kind === 'heavy' ? 'Leg Sweep' : move?.kind === 'kick' ? 'Mma Kick' :
      move ? 'Lead Jab' :
      fighter.y > .07 ? 'Jumping' : fighter.crouch ? 'Crouch Idle' :
      Math.abs(fighter.motion) > .1 ? fighter.motion * fighter.dir < 0 ? 'Standing Walk Back' :
        Math.abs(fighter.motion) > .78 ? 'Standing Run Forward' : 'Standing Walk Forward' :
        fighter.guard ? 'Standing Block Start' : 'Fighting Idle'
    if (name !== this.stablePose) {
      this.stablePose = name
      this.elapsed = 0
    }
    this.elapsed += delta
    const group = this.groups.get(name) ?? this.groups.get('Fighting Idle')!
    if (this.playback?.group !== group) {
      this.previous?.group.stop()
      this.previous = this.playback
      group.start(true)
      group.pause()
      this.playback = { group, frame: group.from }
      this.mix = this.previous ? 0 : 1
    }
    const pose = this.playback!
    let progress: number
    if (move && attack && !releasing && name === group.name && !fighter.stagger && !fighter.knockdown) {
      const [start, impact, end] = strikeTiming[name] ?? [0, .4, 1]
      progress = move.frame <= attack.startup
        ? start + (impact - start) * move.frame / attack.startup
        : impact + (end - impact) * (move.frame - attack.startup) / (attack.active + attack.recovery)
    } else if (name.startsWith('Standing Walk') || name === 'Standing Run Forward') {
      const stride = name === 'Standing Run Forward' ? 1.697 : name === 'Standing Walk Back' ? .857 : 1.115
      this.gait = (this.gait + Math.min(.40, travel) / stride) % 1
      progress = this.gait
    } else if (name === 'Fighting Idle' || name === 'Crouch Idle') {
      progress = (this.elapsed * .34) % 1
    } else {
      progress = Math.min(.998, this.elapsed * (name === 'Standing Block Start' ? 3.4 : .95))
    }
    pose.frame = group.from + (group.to - group.from) * Math.min(.999, progress)
    this.mix = Math.min(1, this.mix + delta * (move && !releasing ? 30 : 13))
    const weight = smooth(this.mix)
    if (this.previous) {
      this.previous.group.setWeightForAllAnimatables(1 - weight).goToFrame(this.previous.frame, true)
      if (this.mix === 1) {
        this.previous.group.stop()
        this.previous = undefined
      }
    }
    group.setWeightForAllAnimatables(weight).goToFrame(pose.frame, true)
  }

  private applyWeaponPose() {
    if (!this.ultimate || !this.recoil || this.recoil >= 10 || !this.hand.rotationQuaternion) return
    const release = Math.min(1, this.recoil / 6)
    const snap = Math.sin(Math.PI * release) * .29
    this.hand.rotationQuaternion.multiplyInPlace(Quaternion.RotationAxis(Vector3.Forward(), -snap))
    const [upper, lower] = this.strings
    if (!upper.rotationQuaternion || !lower.rotationQuaternion) return
    const [a, b] = [upper, lower].map(string =>
      string.position.add(Vector3.Up().rotateByQuaternionToRef(string.rotationQuaternion!, new Vector3()).scale(string.scaling.y)),
    )
    const relaxed = Vector3.Center(upper.position, lower.position)
    const nock = Vector3.Lerp(Vector3.Center(a, b), relaxed, Math.min(1, this.recoil / 4))
    for (const string of this.strings) {
      const direction = nock.subtract(string.position)
      string.scaling.y = direction.length()
      Quaternion.FromUnitVectorsToRef(Vector3.UpReadOnly, direction.normalize(), string.rotationQuaternion!)
    }
  }
}

export function keepRamaAnimationsInPlace(groups: AnimationGroup[]) {
  for (const group of groups) {
    for (const track of group.targetedAnimations) {
      if (track.target.name !== 'mixamorig:Hips' || track.animation.targetProperty !== 'position') continue
      const keys = track.animation.getKeys()
      const origin = keys[0]?.value as Vector3 | undefined
      if (!origin) continue
      track.animation.setKeys(keys.map(key => ({
        ...key, value: new Vector3(origin.x, origin.y, (key.value as Vector3).z),
      })))
    }
  }
}
