import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader'
import { GLTFLoaderAnimationStartMode } from '@babylonjs/loaders/glTF/glTFFileLoader'
import type { Scene } from '@babylonjs/core/scene'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { FighterId } from './roster'
import { lankaRoot } from './lanka-arena'

export async function loadCombatClips(scene: Scene, id: FighterId, nodes: TransformNode[]) {
  const targets = new Map(nodes.map(node => [node.name, node]))
  const container = await LoadAssetContainerAsync(new URL(`${id}-combat-clips.glb`, lankaRoot).href, scene, {
    pluginOptions: { gltf: { animationStartMode: GLTFLoaderAnimationStartMode.NONE } },
  })
  try {
    for (const group of container.animationGroups) {
      for (const track of group.targetedAnimations) {
        if (!targets.has(track.target.name)) throw new Error(`Unmapped ${id} animation bone ${track.target.name}`)
      }
    }
    return container.animationGroups.map(group => group.clone(group.name, target => targets.get(target.name)!, true))
  } finally {
    container.dispose()
  }
}
