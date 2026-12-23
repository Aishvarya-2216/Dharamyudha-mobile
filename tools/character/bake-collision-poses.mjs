/** Bake the same preserved node transforms used by the renderer for deterministic collision sampling. */
import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import { writeFile } from 'node:fs/promises'

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS)
const joints = ['Hips', 'Spine2', 'Head', 'LeftHand', 'RightHand', 'LeftFoot', 'RightFoot', 'LeftToeBase', 'RightToeBase', 'SwordTip']
const library = {}
for (const [id, filename] of [['rama', 'Rama_Kodanda_Arrow_Mobile.glb'], ['ravana', 'Ravana_TenHeads_Sword_Mobile.glb']]) {
  const original = await io.read('public/models/lanka/' + filename)
  const imported = await io.read('public/models/lanka/' + id + '-combat-clips.glb')
  const nodes = original.getRoot().listNodes()
  const names = new Map(nodes.map(node => [node.getName(), node]))
  const rest = new Map(nodes.map(node => [node, { translation: [...node.getTranslation()], rotation: [...node.getRotation()], scale: [...node.getScale()] }]))
  const blade = names.get('BladeLP_DefaultMaterial_0')
  let swordTip = Vector3.Zero()
  if (blade) {
    const positions = blade.getMesh().listPrimitives()[0].getAttribute('POSITION')
    for (let n = 0; n < positions.getCount(); n++) {
      const p = positions.getElement(n, [])
      if (p[2] < swordTip.z) swordTip = Vector3.FromArray(p)
    }
  }
  const clips = {}
  for (const [document, inPlace] of [[original, true], [imported, false]]) {
    for (const animation of document.getRoot().listAnimations()) {
      const channels = animation.listChannels().filter(channel => names.has(channel.getTargetNode().getName()))
      const duration = Math.max(...channels.map(channel => channel.getSampler().getInput().getMax([])[0]))
      const samples = []
      for (let index = 0; index <= 60; index++) {
        const time = duration * index / 60
        const transforms = new Map([...rest].map(([node, value]) => [node, { ...value }]))
        for (const channel of channels) {
          const node = names.get(channel.getTargetNode().getName())
          const sampler = channel.getSampler()
          const input = sampler.getInput().getArray()
          const output = sampler.getOutput()
          let upper = 0
          while (upper < input.length - 1 && input[upper] < time) upper++
          const lower = Math.max(0, upper - 1)
          const weight = upper === lower ? 0 : (time - input[lower]) / (input[upper] - input[lower])
          const a = output.getElement(lower, []), b = output.getElement(upper, [])
          const path = channel.getTargetPath()
          let value = path === 'rotation'
            ? Quaternion.Slerp(Quaternion.FromArray(a), Quaternion.FromArray(b), weight).asArray()
            : a.map((v, i) => v + (b[i] - v) * weight)
          if (inPlace && node.getName() === 'mixamorig:Hips' && path === 'translation') {
            const first = output.getElement(0, [])
            value = [first[0], first[1], value[2]]
          }
          transforms.get(node)[path] = value
        }
        const visibility = names.get('Crystal_Sword_Prototype_Visibility')
        if (visibility) transforms.get(visibility).scale = [1, 1, 1]
        const cache = new Map()
        const world = node => {
          if (cache.has(node)) return cache.get(node)
          const value = transforms.get(node)
          const local = Matrix.Compose(Vector3.FromArray(value.scale), Quaternion.FromArray(value.rotation), Vector3.FromArray(value.translation))
          const parent = node.getParentNode()
          const matrix = parent ? local.multiply(world(parent)) : local
          cache.set(node, matrix)
          return matrix
        }
        samples.push(joints.map(joint => {
          const p = joint === 'SwordTip' ? blade ? Vector3.TransformCoordinates(swordTip, world(blade)) : Vector3.Zero()
            : world(names.get('mixamorig:' + joint)).getTranslation()
          return p.asArray().map(value => Math.round(value * 10000) / 10000)
        }))
      }
      clips[animation.getName()] = samples
    }
  }
  library[id] = clips
}
await writeFile('src/assets/collision-poses.json', JSON.stringify({ joints, library }))
console.log('Baked collision poses for both supplied rigs')
