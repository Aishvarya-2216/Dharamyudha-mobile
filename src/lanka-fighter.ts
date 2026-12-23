import type { AnimationGroup } from '@babylonjs/core/Animations/animationGroup'
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector'
import { ImportMeshAsync } from '@babylonjs/core/Loading/sceneLoader'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer'
import type { Scene } from '@babylonjs/core/scene'
import { GLTFLoaderAnimationStartMode } from '@babylonjs/loaders/glTF/glTFFileLoader'
import '@babylonjs/loaders/glTF/2.0/Extensions/KHR_materials_specular'
import { attackData, type Arrow, type AttackStyle, type Fighter } from './combat'
import { lankaRoot } from './lanka-arena'
import type { FighterId } from './roster'
import { loadCombatClips } from './combat-clips'

export const suppliedRamaFile = 'Rama_Kodanda_Arrow_Mobile.glb'
export const suppliedRavanaFile = 'Ravana_TenHeads_Sword_Mobile.glb'
type Playback = { group: AnimationGroup; frame: number }
const smooth = (x: number) => x * x * (3 - 2 * x)
const directionalClips: Record<AttackStyle, string> = {
  cross: 'Jab Cross Combination', hook: 'Hook', uppercut: 'Surprise Uppercut',
  roundhouse: 'Roundhouse Kick', stepKick: 'Mma Kick', highKick: 'Martelo 2',
}
// The midpoint is the sampled hand or foot contact in the source clip.
const strikeTiming: Record<string, readonly [number, number, number]> = {
  'Lead Jab': [.06, .28, .74], 'Cross Punch': [.12, .57, .89], 'Hook': [.15, .42, .80],
  'Surprise Uppercut': [.14, .35, .74], 'Mma Kick': [.08, .41, .85], 'Leg Sweep': [.08, .48, .88],
  'Roundhouse Kick': [.10, .44, .88], 'Martelo 2': [.04, .38, .88], 'Standing Draw Arrow': [0, .96, 1],
  'Great Sword Casting': [.04, .49, .96],
  'Jab Cross Combination': [.245, .333, .57],
}

export class LankaFighter {
  readonly root: TransformNode
  private readonly weapon: TransformNode
  private readonly hand?: TransformNode
  private readonly mounted?: TransformNode
  private readonly arrowClone?: TransformNode
  private readonly strings: TransformNode[] = []
  private readonly weaponVisibility?: TransformNode
  private readonly bladeTip?: TransformNode
  private bladeTracing = false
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
  private reactionSerial = -1
  private previousWinner = false
  private victoryTime = 0

  private constructor(scene: Scene, private readonly id: FighterId, root: TransformNode, animationGroups: AnimationGroup[],
    nodes: TransformNode[]) {
    this.root = root
    this.groups = new Map(animationGroups.map(group => [group.name, group]))
    const find = (name: string) => {
      const node = nodes.find(item => item.name === name)
      if (!node) throw new Error(`${id} is missing ${name}`)
      return node
    }
    keepRamaAnimationsInPlace(animationGroups)
    if (id === 'ravana') {
      this.weapon = find('Crystal_Sword_Prototype_Socket')
      this.weapon.setEnabled(false)
      this.weaponVisibility = find('Crystal_Sword_Prototype_Visibility')
      find('Ravana_TenHead_Crown_Fan')
      const blade = find('BladeLP_DefaultMaterial_0')
      if (!(blade instanceof Mesh)) throw new Error('Ravana is missing the sword blade mesh')
      const positions = blade.getVerticesData(VertexBuffer.PositionKind)!
      const tip = new TransformNode('Ravana sword trail tip', scene)
      tip.parent = blade
      for (let i = 0; i < positions.length; i += 3) {
        if (positions[i + 2] < tip.position.z) tip.position.set(positions[i], positions[i + 1], positions[i + 2])
      }
      this.bladeTip = tip
      scene.onAfterAnimationsObservable.add(() => this.applyEquipmentPose())
      return
    }
    this.weapon = find('Kodanda_Bow_Socket')
    this.weaponVisibility = find('Kodanda_Bow_Visibility')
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
    scene.onAfterAnimationsObservable.add(() => this.applyEquipmentPose())
  }

  static async load(scene: Scene, id: FighterId) {
    const result = await ImportMeshAsync(new URL(id === 'rama' ? suppliedRamaFile : suppliedRavanaFile, lankaRoot).href, scene, {
      pluginOptions: { gltf: { animationStartMode: GLTFLoaderAnimationStartMode.NONE } },
    })
    const root = new TransformNode(`${id} combat placement`, scene)
    for (const node of [...result.meshes, ...result.transformNodes]) if (!node.parent) node.parent = root
    const actor = new LankaFighter(scene, id, root, result.animationGroups, [...result.meshes, ...result.transformNodes])
    const clips = await loadCombatClips(scene, id, [...result.meshes, ...result.transformNodes])
    for (const group of clips) actor.groups.set(group.name, group)
    const required = ['Fighting Idle', 'Lead Jab', 'Cross Punch', 'Mma Kick', 'Leg Sweep', 'Standing Walk Forward',
      'Standing Walk Back', 'Standing Run Forward', 'Standing Block Start', 'Livershot Knockdown',
      id === 'rama' ? 'Standing Draw Arrow' : 'Great Sword Casting', ...Object.values(directionalClips)]
    for (const name of required) if (!actor.groups.has(name)) throw new Error(`Missing supplied ${id} clip: ${name}`)
    return actor
  }

  swordTip() {
    if (!this.bladeTracing || !this.bladeTip) return undefined
    this.bladeTip.computeWorldMatrix(true)
    return this.bladeTip.getAbsolutePosition()
  }

  get presentation() {
    const visible = this.weapon.getChildMeshes().some(mesh => {
      mesh.computeWorldMatrix(true)
      return mesh.isEnabled() && mesh.isVisible && mesh.getBoundingInfo().boundingBox.extendSizeWorld.length() > .001
    })
    return { id: this.id, clip: this.stablePose, frame: this.playback?.frame ?? 0, weaponVisible: visible }
  }

  draw(fighter: Fighter, delta: number, arrow: Arrow | null, won: boolean, lost = false) {
    if (this.lastFighter && this.lastFighter !== fighter) {
      this.previous?.group.stop()
      this.playback?.group.stop()
      this.previous = this.playback = undefined
      this.victoryTime = this.gait = this.elapsed = 0
    }
    const travel = this.lastFighter === fighter ? Math.abs(fighter.x - this.lastX) : 0
    this.lastFighter = fighter
    this.lastX = fighter.x
    this.root.position.set(fighter.x, fighter.y, 0)
    const targetYaw = fighter.dir * (this.id === 'rama' ? 1.16 : 1.04)
    if (delta === 0 || Math.abs(targetYaw - this.facing) > 2) this.facing = targetYaw
    else this.facing += (targetYaw - this.facing) * Math.min(1, delta * 15)
    this.root.rotation.y = this.facing
    const move = fighter.move
    const attack = move && attackData(fighter.id, move.kind, 'lanka', move.style)
    this.ultimate = move?.kind === 'special'
    this.recoil = this.ultimate && move && attack
      ? Math.max(0, move.frame - attack.startup + 1) : 0
    const releasing = this.id === 'rama' && this.ultimate && this.recoil >= 10
    this.weapon.setEnabled(this.ultimate && (this.id === 'ravana' || this.recoil < 16))
    this.mounted?.setEnabled(this.ultimate && !this.recoil)
    this.bladeTracing = Boolean(this.id === 'ravana' && this.ultimate && attack && move &&
      move.frame >= attack.startup - 9 && move.frame <= attack.startup + attack.active + 6)
    for (const string of this.strings) string.setEnabled(this.ultimate && this.recoil < 16)

    this.arrowClone?.setEnabled(Boolean(arrow))
    if (this.arrowClone && arrow) {
      this.arrowClone.position.set(arrow.x, arrow.y, .12)
      this.arrowClone.rotationQuaternion = Quaternion.RotationYawPitchRoll(arrow.direction === 1 ? 0 : Math.PI, 0, 0)
    }

    this.victoryTime = won ? this.victoryTime + delta : 0
    const victory = won && this.victoryTime > (this.groups.get('Victory Salute')!.to - this.groups.get('Victory Salute')!.from) / 60
    const name = fighter.hp <= 0 ? 'Defeat' : lost ? 'Defeated Kneel' : won ? (victory ? 'Victory Hold' : 'Victory Salute') :
      fighter.knockdown > 30 ? 'Livershot Knockdown' : fighter.knockdown ? 'Recovery' :
      fighter.stagger ? (fighter.reaction === 'block' ? 'Block Impact' : fighter.reaction === 'head' ? 'Head Hit' : 'Body Hit') :
      move?.style ? directionalClips[move.style] :
      move?.kind === 'special' ? (this.id === 'ravana' ? 'Great Sword Casting' : releasing ? 'Fighting Idle' : 'Standing Draw Arrow') :
      move?.kind === 'heavy' ? 'Leg Sweep' : move?.kind === 'kick' ? 'Mma Kick' :
      move ? 'Lead Jab' :
      fighter.y > .07 ? 'Jumping' : fighter.crouch ? 'Crouch Idle' :
      Math.abs(fighter.motion) > .1 ? fighter.motion * fighter.dir < 0 ? 'Standing Walk Back' :
        Math.abs(fighter.motion) > .78 ? 'Standing Run Forward' : 'Standing Walk Forward' :
        fighter.guard ? 'Standing Block Start' : 'Fighting Idle'
    if (name !== this.stablePose || this.reactionSerial !== fighter.reactionSerial || this.previousWinner !== won) {
      this.stablePose = name
      this.elapsed = 0
    }
    this.reactionSerial = fighter.reactionSerial
    this.previousWinner = won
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
      if (name === 'Great Sword Casting' && move.frame > attack.startup) {
        const after = move.frame - attack.startup
        progress = after <= attack.active ? impact + .026 * after / attack.active
          : impact + .026 + (end - impact - .026) * (after - attack.active) / attack.recovery
      }
    } else if (name.startsWith('Standing Walk') || name === 'Standing Run Forward') {
      const stride = name === 'Standing Run Forward' ? 1.697 : name === 'Standing Walk Back' ? .857 : 1.115
      this.gait = (this.gait + Math.min(.40, travel) / stride) % 1
      progress = this.gait
    } else if (name === 'Victory Salute') {
      progress = Math.min(.999, this.elapsed * 60 / (group.to - group.from))
    } else if (name === 'Defeat' || name === 'Defeated Kneel') {
      progress = Math.min(.999, this.elapsed * 60 / (group.to - group.from))
    } else if (name === 'Victory Hold') {
      progress = (this.elapsed * 60 / (group.to - group.from)) % 1
    } else if (name === 'Recovery') {
      progress = .45 + .55 * (1 - fighter.knockdown / 30)
    } else if (['Body Hit', 'Head Hit', 'Block Impact'].includes(name)) {
      progress = Math.min(.96, this.elapsed * (name === 'Block Impact' ? 4 : 2.9))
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

  private applyEquipmentPose() {
    const visible = this.ultimate && (this.id === 'ravana' || this.recoil < 16)
    // Equipment gates run after animation blending so old idle visibility tracks cannot hide a new ultimate.
    this.weapon.setEnabled(visible)
    this.weaponVisibility?.scaling.setAll(visible ? 1 : 0)
    this.mounted?.scaling.setAll(this.ultimate && !this.recoil ? 1 : 0)
    if (!this.ultimate || !this.recoil || this.recoil >= 10 || !this.hand?.rotationQuaternion) return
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
