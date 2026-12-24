import { Animation } from '@babylonjs/core/Animations/animation'
import { AnimationGroup } from '@babylonjs/core/Animations/animationGroup'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { Scene } from '@babylonjs/core/scene'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

describe('Lanka evasion animation roots', () => {
  beforeEach(() => vi.stubGlobal('document', {
    baseURI: 'http://localhost/',
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }))
  afterEach(() => vi.unstubAllGlobals())

  it('keeps jump and roll root tracks in place for combat-driven displacement', async () => {
    const { keepRamaAnimationsInPlace } = await import('./lanka-fighter')
    const engine = new NullEngine()
    const scene = new Scene(engine)
    const groups = ['Jumping', 'Sprinting Forward Roll'].map(name => {
      const group = new AnimationGroup(name, scene)
      const animation = new Animation(`${name} hips`, 'position', 30, Animation.ANIMATIONTYPE_VECTOR3)
      animation.setKeys([
        { frame: 0, value: new Vector3(1, 2, 3) },
        { frame: 36, value: new Vector3(4, 5, 6) },
      ])
      group.addTargetedAnimation(animation, { name: 'mixamorig:Hips' })
      return group
    })
    keepRamaAnimationsInPlace(groups)
    for (const group of groups) {
      const keys = group.targetedAnimations[0].animation.getKeys()
      expect(keys.map(key => (key.value as Vector3).asArray())).toEqual([[1, 2, 3], [1, 2, 3]])
    }
    scene.dispose()
    engine.dispose()
  })

  it('preserves the existing forward depth track for non-evasion clips', async () => {
    const { keepRamaAnimationsInPlace } = await import('./lanka-fighter')
    const engine = new NullEngine()
    const scene = new Scene(engine)
    const group = new AnimationGroup('Standing Walk Forward', scene)
    const animation = new Animation('walk hips', 'position', 30, Animation.ANIMATIONTYPE_VECTOR3)
    animation.setKeys([
      { frame: 0, value: new Vector3(1, 2, 3) },
      { frame: 36, value: new Vector3(4, 5, 6) },
    ])
    group.addTargetedAnimation(animation, { name: 'mixamorig:Hips' })
    keepRamaAnimationsInPlace([group])
    expect(animation.getKeys().map(key => (key.value as Vector3).asArray())).toEqual([[1, 2, 3], [1, 2, 6]])
    scene.dispose()
    engine.dispose()
  })
})
