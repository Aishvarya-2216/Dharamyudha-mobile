import { Color3 } from '@babylonjs/core/Maths/math.color'
import { Vector3, Vector4 } from '@babylonjs/core/Maths/math.vector'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import { Constants } from '@babylonjs/core/Engines/constants'
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder'
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder'
import { CreateGround } from '@babylonjs/core/Meshes/Builders/groundBuilder'
import { CreateLathe } from '@babylonjs/core/Meshes/Builders/latheBuilder'
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer'
import type { Material } from '@babylonjs/core/Materials/material'
import type { Scene } from '@babylonjs/core/scene'
import type { Quality } from './settings'

export const lankaRoot = new URL('models/lanka/', new URL(import.meta.env.BASE_URL, document.baseURI))

const vertex = `precision highp float;
attribute vec3 position;
attribute vec2 uv;
uniform mat4 worldViewProjection;
varying vec2 vUV;
void main() { vUV = uv; gl_Position = worldViewProjection * vec4(position, 1.); }`

const matteFragment = `precision mediump float;
varying vec2 vUV;
uniform sampler2D plate;
void main() { gl_FragColor = texture2D(plate, vUV); }`
const contactFragment = `precision mediump float;
varying vec2 vUV;
void main() {
 vec2 p = (vUV - .5) * 2.;
 float fall = 1. - smoothstep(.08, 1., dot(p,p));
 gl_FragColor = vec4(.11,.062,.042,fall*fall*.42);
}`
const sealFragment = `precision mediump float;
varying vec2 vUV;
void main() {
 vec2 p = (vUV - .5) * 2.;
 float r = length(p);
 float angle = atan(p.y, p.x);
 float lotus = .44 + .045 * cos(angle * 8.);
 float dist = min(min(abs(r - .86), abs(r - .78)), min(abs(r - lotus), abs(r - .19)));
 float ink = 1. - smoothstep(.009, .009 + max(fwidth(r), .005), dist);
 gl_FragColor = vec4(.33,.202,.103,ink*.74);
}`

const noise = `float noise(vec2 p) {
 vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
 vec4 h = fract(sin(vec4(dot(i,vec2(127.1,311.7)),dot(i+vec2(1,0),vec2(127.1,311.7)),
 dot(i+vec2(0,1),vec2(127.1,311.7)),dot(i+1.,vec2(127.1,311.7))))*43758.5453);
 return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y);
}`
const flameFragment = `precision mediump float;
varying vec2 vUV;
uniform float time;${noise}
void main() {
 float y = vUV.y;
 float n = .67*noise(vec2(vUV.x*6.,y*5.-time*3.6))+.33*noise(vec2(vUV.x*14.,y*10.-time*5.));
 float x = abs(vUV.x-.5 + (noise(vec2(y*6.,time*3.))-.5)*.26*y);
 float w = .46*(1.-.8*y);
 float a = smoothstep(.02,.28,(w-x)/(w+.01)+n*.76-y*.85-.28)*smoothstep(0.,.1,y)*(1.-smoothstep(.76,1.,y));
 float heat = clamp(.7-y*.62-x*.75+n*.45,0.,1.);
 vec3 col = mix(vec3(.86,.16,.026),vec3(1.,.93,.55),smoothstep(.35,.9,heat));
 gl_FragColor = vec4(col,a*.85);
}`
const fogFragment = `precision mediump float;
varying vec2 vUV;
uniform float time;${noise}
void main() {
 vec2 p = vUV*vec2(13.,2.);
 float drift = noise(p+vec2(time*.085,0.))*.68+noise(p*2.1-vec2(time*.10,0.))*.32;
 float falloff = sin(vUV.x*3.14159)*pow(sin(vUV.y*3.14159),2.);
 gl_FragColor = vec4(.47,.405,.45,falloff*drift*.25);
}`

export class LankaArena {
  private nextClothUpdate = 0
  private readonly backdrop: Mesh
  private readonly contacts: Mesh[] = []
  private readonly stone: [PBRMaterial, Texture][] = []
  private readonly flags: { mesh: Mesh; rest: Float32Array; vertices: Float32Array; seed: number }[] = []
  private readonly flames: { mesh: Mesh; material: ShaderMaterial; seed: number }[] = []
  private readonly fog: { mesh: Mesh; material: ShaderMaterial }[] = []

  constructor(scene: Scene) {
    const tex = (name: string, tiling = 1) => {
      const map = new Texture(new URL(name + '.webp', lankaRoot).href, scene)
      map.uScale = map.vScale = tiling
      map.anisotropicFilteringLevel = 8
      return map
    }
    const stone = (name: string, prefix: string, tint: Color3, tiling = 1) => {
      const mat = new PBRMaterial(name, scene)
      mat.albedoTexture = tex(prefix + '-stone', tiling)
      mat.albedoColor = tint
      mat.directIntensity = .86
      const normal = tex(prefix + '-normal', tiling)
      normal.gammaSpace = false
      normal.level = .5
      mat.bumpTexture = normal
      mat.metallicTexture = tex(prefix + '-surface', tiling)
      mat.metallicTexture.gammaSpace = false
      mat.metallic = 0
      mat.roughness = .93
      mat.useAmbientOcclusionFromMetallicTextureRed = true
      mat.useRoughnessFromMetallicTextureGreen = true
      mat.useRoughnessFromMetallicTextureAlpha = false
      this.stone.push([mat, normal])
      return mat
    }

    this.backdrop = CreatePlane('Lanka fortress matte', { width: 59, height: 33.2 }, scene)
    this.backdrop.position.set(0, -1.3, -34)
    const matte = new ShaderMaterial('Baked sunset and distant fortress', scene,
      { vertexSource: vertex, fragmentSource: matteFragment },
      { attributes: ['position', 'uv'], uniforms: ['worldViewProjection'], samplers: ['plate'] })
    const plate = tex('fortress')
    plate.wrapU = plate.wrapV = Texture.CLAMP_ADDRESSMODE
    matte.setTexture('plate', plate)
    matte.backFaceCulling = false
    this.backdrop.material = matte
    this.backdrop.isPickable = false

    const contact = new ShaderMaterial('Ground contact shadow', scene,
      { vertexSource: vertex, fragmentSource: contactFragment },
      { attributes: ['position', 'uv'], uniforms: ['worldViewProjection'], needAlphaBlending: true })
    for (let i = 0; i < 2; i++) {
      const shadow = CreateGround('Shaded foot contact', { width: 1.5, height: .77 }, scene)
      shadow.position.y = .012
      shadow.material = contact
      shadow.isPickable = false
      this.contacts.push(shadow)
    }

    const floor = CreateGround('Unobstructed sandstone court', { width: 27, height: 11, subdivisions: 18 }, scene)
    floor.position.z = 1.7
    floor.material = stone('Sandstone paving', 'court', new Color3(1, .89, .77), 3.6)
    floor.receiveShadows = true
    floor.isPickable = false
    const floorPositions = floor.getVerticesData(VertexBuffer.PositionKind)!
    const floorLight: number[] = []
    for (let i = 0; i < floorPositions.length; i += 3) {
      const edge = Math.min(1, Math.max(0, (Math.abs(floorPositions[i]) - 5.2) / 4.5))
      const rear = Math.min(1, Math.max(0, (-floorPositions[i + 2] - 3) / 2))
      const shade = 1 - .21 * edge - .25 * rear
      floorLight.push(shade, shade * .96, shade * .93, 1)
    }
    floor.setVerticesData(VertexBuffer.ColorKind, floorLight)

    const blocks = stone('Weathered fortress masonry', 'fortress-masonry', new Color3(.85, .77, .72))
    const mold = stone('Carved sandstone trim', 'fortress-masonry', new Color3(1, .86, .69))
    const relief = new PBRMaterial('Carved lion relief', scene)
    relief.albedoTexture = tex('lion-relief')
    relief.albedoColor = new Color3(.88, .73, .57)
    relief.metallic = 0
    relief.roughness = .92
    relief.backFaceCulling = false
    const reliefNormal = tex('lion-relief-normal')
    reliefNormal.level = .67
    reliefNormal.gammaSpace = false
    relief.bumpTexture = reliefNormal
    this.stone.push([relief, reliefNormal])
    const bronze = new PBRMaterial('Patinated bronze and engravings', scene)
    bronze.albedoColor = new Color3(.32, .186, .086)
    bronze.metallic = .38
    bronze.roughness = .72
    const batches = new Map<Material, Mesh[]>()
    const collect = (mesh: Mesh, material: Material, x: number, y: number, z: number) => {
      mesh.material = material
      mesh.position.set(x, y, z)
      const positions = mesh.getVerticesData(VertexBuffer.PositionKind)!
      const normals = mesh.getVerticesData(VertexBuffer.NormalKind)!
      const colors: number[] = []
      for (let i = 0; i < positions.length; i += 3) {
        const worldY = y + positions[i + 1]
        const shade = (.79 + .21 * Math.min(1, Math.max(0, worldY) * 1.9)) * (normals[i + 1] < -.5 ? .7 : 1)
        colors.push(shade, shade * .98, shade * .96, 1)
      }
      mesh.setVerticesData(VertexBuffer.ColorKind, colors)
      const batch = batches.get(material) ?? []
      batch.push(mesh)
      batches.set(material, batch)
      return mesh
    }
    const box = (mat: Material, x: number, y: number, z: number, width: number, height: number, depth: number) => {
      const u = (x * .137 + y * .213) % 1
      const v = (y * .37 + z * .19) % 1
      const uv = (w: number, h: number) => new Vector4(u, v, u + w * .85, v + h * .85)
      const mesh = CreateBox('Sandstone course', { width, height, depth,
        faceUV: [uv(width, height), uv(width, height), uv(depth, height), uv(depth, height), uv(width, depth), uv(width, depth)],
      }, scene)
      return collect(mesh, mat, x, y, z)
    }
    const lathe = (mat: Material, x: number, y: number, z: number, profile: number[][], tessellation = 16) =>
      collect(CreateLathe('Carved profile', {
        shape: profile.map(([r, height]) => new Vector3(r, height, 0)), tessellation, sideOrientation: Mesh.DOUBLESIDE,
      }, scene), mat, x, y, z)
    const rosette = (x: number, y: number, z: number, radius: number) => {
      const boss = collect(CreateCylinder('Lotus boss', { diameter: radius * .67, height: .044, tessellation: 12 }, scene), bronze, x, y, z)
      boss.rotation.x = Math.PI / 2
      for (let i = 0; i < 8; i++) {
        const angle = i * Math.PI / 4
        const petal = collect(CreateCylinder('Lotus petal', { height: .037, diameter: radius * .84, tessellation: 6 }, scene),
          mold, x + Math.cos(angle) * radius * .68, y + Math.sin(angle) * radius * .68, z)
        petal.scaling.x = .49
        petal.rotation.set(Math.PI / 2, angle + Math.PI / 2, 0)
      }
    }

    for (const [y, h, d] of [[.12, .24, .64], [.34, .24, .41], [.52, .12, .59], [.58, .034, .64]]) {
      box(y === .34 ? blocks : mold, 0, y, -3.55, 27, h, d)
    }
    for (let i = -22; i <= 22; i++) {
      const x = i * .58
      const post = lathe(i % 5 ? blocks : mold, x, .52, -3.54,
        [[.27, 0], [.256, .26], [.20, .33], [.115, .4], [0, .46]], 4)
      post.rotation.y = Math.PI / 4
      if (i % 5 === 0) {
        box(mold, x, .49, -3.42, .4, .91, .53)
        rosette(x, .42, -3.126, .092)
      }
    }

    for (const side of [-1, 1]) {
      const x = side * 7.35
      const z = -2.30
      for (const [y, w, h] of [[.08, 1.41, .15], [.22, 1.26, .15], [.37, 1.14, .16], [1.01, .96, 1.2],
        [1.66, 1.15, .16], [1.81, 1.02, .13], [4.13, 1.09, .16], [4.32, 1.29, .18], [4.51, 1.45, .23]]) {
        box(y === 1.01 ? blocks : mold, x, y, z, w, h, w * .87)
      }
      lathe(mold, x, 1.86, z, [[.47, 0], [.47, .10], [.41, .18], [.37, .26],
        [.34, 1.72], [.43, 1.91], [.48, 2.08], [.61, 2.22]], 12)
      const panel = CreatePlane('Lion relief facing', { width: .86, height: 2.1 }, scene)
      collect(panel, relief, x, 2.92, z + .496)
      for (const y of [.67, 1.25]) rosette(x, y, z + .49, .17)
      for (const fx of [x - .453, x + .453]) box(mold, fx, 2.91, z + .483, .079, 2.2, .09)
      for (const fx of [x - .36, x + .36]) box(mold, fx, 1.03, z + .43, .075, .91, .09)
      for (const height of [3.87, 4.04]) {
        for (let i = -4; i <= 4; i++) box(mold, x + i * .119, height, z + .46, .072, .13, .14)
      }
      const fireX = side * 4.8
      box(blocks, fireX, .24, -2.35, .55, .48, .55)
      box(mold, fireX, .51, -2.35, .68, .085, .61)
      rosette(fireX, .28, -2.05, .108)
      lathe(bronze, fireX, .53, -2.35, [[.16,0], [.255,.08], [.33,.22], [.34,.25], [.3,.27], [.27,.23], [.11,.13]], 24)
      const poleX = side * 6.57
      const poleZ = -7.1
      collect(CreateCylinder('Flag mast', { height: 3.7, diameter: .045, tessellation: 6 }, scene), bronze, poleX, 1.85, poleZ)
      const flag = CreateGround('Crimson fortress pennant', { width: 1.58, height: .67, subdivisionsX: 12, subdivisionsY: 4, updatable: true }, scene)
      flag.rotation.x = Math.PI / 2
      flag.position.set(poleX + .79, 3.29, poleZ)
      const cloth = new StandardMaterial('Crimson cloth', scene)
      cloth.diffuseColor = new Color3(.38, .034, .032)
      cloth.specularColor = Color3.Black()
      cloth.backFaceCulling = false
      flag.material = cloth
      flag.isPickable = false
      const rest = Float32Array.from(flag.getVerticesData(VertexBuffer.PositionKind)!)
      this.flags.push({ mesh: flag, rest, vertices: rest.slice(), seed: side * 2 })
      for (let i = 0; i < 2; i++) {
        const material = new ShaderMaterial('Brazier flame', scene, { vertexSource: vertex, fragmentSource: flameFragment },
          { attributes: ['position', 'uv'], uniforms: ['worldViewProjection', 'time'], needAlphaBlending: true })
        material.backFaceCulling = false
        material.alphaMode = Constants.ALPHA_ADD
        const fire = CreatePlane('Fire plume', { width: .75, height: 1.17 }, scene)
        fire.material = material
        fire.position.set(fireX, 1.26 - i * .07, -2.33 + i * .07)
        fire.billboardMode = Mesh.BILLBOARDMODE_Y
        fire.isPickable = false
        this.flames.push({ mesh: fire, material, seed: side * 11 + i * 3.9 })
      }
    }

    const seal = CreateGround('Inlaid courtyard seal', { width: 2.7, height: 2.7 }, scene)
    seal.position.set(0, .014, .35)
    seal.material = new ShaderMaterial('Courtyard inlay', scene, { vertexSource: vertex, fragmentSource: sealFragment },
      { attributes: ['position', 'uv'], uniforms: ['worldViewProjection'], needAlphaBlending: true })
    seal.isPickable = false
    seal.freezeWorldMatrix()
    for (const batch of batches.values()) {
      const mesh = Mesh.MergeMeshes(batch, true, true)
      if (mesh) {
        mesh.isPickable = false
        mesh.receiveShadows = true
        mesh.freezeWorldMatrix()
      }
    }
    for (let i = 0; i < 2; i++) {
      const mesh = CreatePlane('Courtyard ground mist', { width: 28 - 4 * i, height: 1.85 + .43 * i }, scene)
      mesh.position.set(0, .51 + i * .4, -4.1 - i * 4.1)
      const material = new ShaderMaterial('Low valley mist', scene, { vertexSource: vertex, fragmentSource: fogFragment },
        { attributes: ['position', 'uv'], uniforms: ['worldViewProjection', 'time'], needAlphaBlending: true })
      material.backFaceCulling = false
      mesh.material = material
      mesh.isPickable = false
      this.fog.push({ mesh, material })
    }
  }

  quality(preset: Quality) {
    for (const [material, normal] of this.stone) material.bumpTexture = preset === 'low' ? null : normal
    this.flames.forEach((flame, i) => flame.mesh.setEnabled(preset !== 'low' || i % 2 === 0))
    this.fog.forEach((fog, i) => fog.mesh.setEnabled(preset !== 'low' && (preset !== 'medium' || i === 0)))
  }

  update(time: number, cameraX: number, firstX: number, firstY: number, secondX: number, secondY: number) {
    this.contacts[0].position.x = firstX
    this.contacts[0].setEnabled(firstY < .3)
    this.contacts[1].position.x = secondX
    this.contacts[1].setEnabled(secondY < .3)
    this.backdrop.position.x = cameraX * .63
    for (const layer of this.fog) if (layer.mesh.isEnabled()) layer.material.setFloat('time', time)
    for (const fire of this.flames) if (fire.mesh.isEnabled()) fire.material.setFloat('time', time + fire.seed)
    if (time < this.nextClothUpdate) return
    this.nextClothUpdate = time + 1 / 24
    for (const flag of this.flags) {
      const { mesh, rest, vertices, seed } = flag
      for (let i = 0; i < rest.length; i += 3) {
        const progress = (rest[i] + .79) / 1.58
        vertices[i + 1] = progress * (.15 * Math.sin(progress * 8 - time * 3 + seed) + .045 * Math.sin(progress * 16 - time * 5))
        vertices[i + 2] = rest[i + 2] * (1 - progress * .48) + progress * .11 * Math.sin(progress * 9 - time * 2)
      }
      mesh.updateVerticesData(VertexBuffer.PositionKind, vertices)
    }
  }
}
