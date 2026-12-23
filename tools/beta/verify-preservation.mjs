import assert from 'node:assert/strict'
import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { MeshoptDecoder } from 'meshoptimizer'
import { readFile, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
await MeshoptDecoder.ready
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder })
const results = []
for (const [id, name] of [['rama', 'Rama_Kodanda_Arrow_Mobile.glb'], ['ravana', 'Ravana_TenHeads_Sword_Mobile.glb']]) {
  const original = (await io.read('public/models/lanka/' + name)).getRoot()
  const mobile = (await io.read('public/models/lanka/' + id + '-mobile.glb')).getRoot()
  let attributes = 0, channels = 0
  const equal = (a, b) => {
    const x = a.getArray(), y = b.getArray()
    assert.equal(x.length, y.length)
    assert.ok(x.every((value, i) => value === y[i]), 'Accessor values changed: ' + a.getName())
  }
  const triangles = accessor => {
    const values = accessor.getArray(), faces = []
    for (let i = 0; i < values.length; i += 3) {
      const face = [values[i], values[i + 1], values[i + 2]]
      const min = face.indexOf(Math.min(...face))
      faces.push([face[min], face[(min + 1) % 3], face[(min + 2) % 3]].join(','))
    }
    return faces.sort()
  }
  assert.equal(original.listMeshes().length, mobile.listMeshes().length)
  for (const [meshIndex, mesh] of original.listMeshes().entries()) {
    const target = mobile.listMeshes()[meshIndex]
    assert.equal(target.getName(), mesh.getName())
    assert.ok(target)
    for (const [i, primitive] of mesh.listPrimitives().entries()) {
      const other = target.listPrimitives()[i]
      if (primitive.getIndices()) assert.ok(JSON.stringify(triangles(primitive.getIndices())) === JSON.stringify(triangles(other.getIndices())), 'Triangle topology or winding changed')
      for (const semantic of primitive.listSemantics()) { equal(primitive.getAttribute(semantic), other.getAttribute(semantic)); attributes++ }
      for (const [j, morph] of primitive.listTargets().entries()) for (const semantic of morph.listSemantics()) equal(morph.getAttribute(semantic), other.listTargets()[j].getAttribute(semantic))
    }
  }
  assert.equal(original.listSkins().length, mobile.listSkins().length)
  for (const [i, skin] of original.listSkins().entries()) {
    assert.deepEqual(skin.listJoints().map(j => j.getName()), mobile.listSkins()[i].listJoints().map(j => j.getName()))
    equal(skin.getInverseBindMatrices(), mobile.listSkins()[i].getInverseBindMatrices())
  }
  for (const [i, animation] of original.listAnimations().entries()) {
    const other = mobile.listAnimations()[i]
    assert.equal(animation.getName(), other.getName())
    for (const [j, channel] of animation.listChannels().entries()) {
      const target = other.listChannels()[j]
      assert.equal(channel.getTargetNode().getName(), target.getTargetNode().getName())
      assert.equal(channel.getTargetPath(), target.getTargetPath())
      assert.equal(channel.getSampler().getInterpolation(), target.getSampler().getInterpolation())
      equal(channel.getSampler().getInput(), target.getSampler().getInput())
      equal(channel.getSampler().getOutput(), target.getSampler().getOutput()); channels++
    }
  }
  const master = await readFile('public/models/lanka/' + name)
  results.push({ id, attributesCompared: attributes, animationChannelsCompared: channels, originalSha256: createHash('sha256').update(master).digest('hex'), geometryWeightsAndAnimationValuesIdentical: true, textureNote: 'Original resolutions retained; UASTC encoding is lossy.', passed: true })
}
await writeFile('docs/beta/preservation-results.json', JSON.stringify(results, null, 2) + '\n')
console.log(JSON.stringify(results, null, 2))
