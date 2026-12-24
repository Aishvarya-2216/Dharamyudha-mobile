import { SceneInstrumentation } from '@babylonjs/core/Instrumentation/sceneInstrumentation'
import { Engine } from '@babylonjs/core/Engines/engine'
import { Scene } from '@babylonjs/core/scene'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight'
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight'
import { PointLight } from '@babylonjs/core/Lights/pointLight'
import { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder'
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder'
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder'
import { CreateGround } from '@babylonjs/core/Meshes/Builders/groundBuilder'
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder'
import { CreateTorus } from '@babylonjs/core/Meshes/Builders/torusBuilder'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import { HDRCubeTexture } from '@babylonjs/core/Materials/Textures/hdrCubeTexture'
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { Constants } from '@babylonjs/core/Engines/constants'
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { ImportMeshAsync } from '@babylonjs/core/Loading/sceneLoader'
import '@babylonjs/loaders/glTF/2.0/glTFLoader'
import '@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent'
import type { Combat, Fighter, Hit } from './combat'
import { roster, type FighterId } from './roster'
import type { Settings } from './settings'
import { LankaArena, lankaRoot } from './lanka-arena'
import { LankaFighter } from './lanka-fighter'
import { formatGraphicsSnapshot, graphicsSnapshot, hasCanvasDimensions, hasRenderedInitialFrame } from './graphics-diagnostics'

const MODEL_ROOT = new URL(import.meta.env.BASE_URL, document.baseURI)
const joints = ['Hips', 'Torso', 'Head', 'ArmL', 'ArmR', 'ElbowL', 'ElbowR', 'LegL', 'LegR', 'KneeL', 'KneeR'] as const
type Joint = typeof joints[number]
type Pose = Record<Joint, [number, number, number]>
const limbs = (pose: Pose, side: 'L' | 'R', upper: number, lower: number) => {
  pose['Arm' + side as Joint][0] = upper
  pose['Elbow' + side as Joint][0] = lower
}

interface Model {
  root: TransformNode
  joints: Record<Joint, TransformNode>
  hipsHeight: number
}
interface Particle {
  mesh: Mesh
  velocity: Vector3
  age: number
  life: number
}
type Flame = { lobes: Mesh[]; ember: Mesh; x: number; z: number }

async function model(scene: Scene, id: FighterId): Promise<Model> {
  const { asset, rig } = roster[id]
  if (rig !== 'phase-one') throw new Error('Unsupported fighter rig')
  const root = new TransformNode(id, scene)
  const imported = await ImportMeshAsync(new URL(asset, MODEL_ROOT).href, scene)
  for (const mesh of imported.meshes) if (!mesh.parent) mesh.parent = root
  const bones = Object.fromEntries(joints.map(name => {
    const bone = imported.transformNodes.find(node => node.name === name)
    if (!bone) throw new Error(`Missing ${name} in ${id}`)
    bone.rotationQuaternion = null
    return [name, bone]
  })) as Model['joints']
  return { root, joints: bones, hipsHeight: bones.Hips.position.y }
}

function emissive(scene: Scene, name: string, color: Color3) {
  const mat = new StandardMaterial(name, scene)
  mat.disableLighting = true
  mat.emissiveColor = color
  mat.diffuseColor = Color3.Black()
  mat.specularColor = Color3.Black()
  return mat
}

export class Renderer {
  private readonly canvas: HTMLCanvasElement
  private readonly engine: Engine
  private readonly scene: Scene
  private readonly instrumentation: SceneInstrumentation
  private readonly camera: FreeCamera
  private readonly sun: DirectionalLight
  private readonly particles: Particle[] = []
  private readonly flames: Flame[] = []
  private readonly ash: Mesh[] = []
  private readonly spark: StandardMaterial
  private readonly shield: StandardMaterial
  private readonly bright: StandardMaterial
  private readonly braziers: PointLight[] = []
  private readonly arrows: [Mesh, Mesh]
  private readonly shadowCasters: Mesh[] = []
  private shadow?: ShadowGenerator
  private fighters?: [Model, Model]
  private lankaActors?: [LankaFighter, LankaFighter?]
  private trainingTarget?: TransformNode
  private targetHead?: TransformNode
  private readonly lanka?: LankaArena
  private readonly trail?: Mesh
  private readonly swordTrail?: Mesh
  private lastSwordTip?: Vector3
  private swordHistory = new Vector3()
  private readonly contactFlash?: Mesh
  private readonly contactMaterial?: ShaderMaterial
  private contactTime = 0
  private contactLifetime = .16
  private lastUltimate = false
  private time = 0
  private shake = 0
  private cursor = 0
  private particleCount = 8
  private cameraX = 0
  private cameraReady = false
  private readonly observer: ResizeObserver
  private renderScale = 1
  private scaleLimit = 1
  private adaptiveResolution = false
  private measuredTime = 0
  private measuredFrames = 0
  private stableSamples = 0
  private slowSamples = 0
  private renderedFrames = 0
  private initialFrameReady = false
  private contextErrors: string[] = []
  private assetErrors: string[] = []
  private currentSettings?: Settings
  private pixelRatio = window.devicePixelRatio || 1
  private surfaceUnavailable = false
  private resizeFrame = 0
  private readonly handleResize = () => this.scheduleResize()
  private readonly handleContextLost = (event: Event) => {
    const status = (event as WebGLContextEvent).statusMessage
    this.contextErrors.push(`WebGL context lost${status ? `: ${status}` : ''}`)
  }
  private readonly handleContextRestored = () => {
    this.contextErrors.push('WebGL context restored')
    this.scheduleResize()
  }

  constructor(canvas: HTMLCanvasElement, lanka = false) {
    this.canvas = canvas
    const layout = canvas.getBoundingClientRect()
    if (!hasCanvasDimensions({ width: layout.width, height: layout.height })) {
      throw new Error('The arena canvas has no visible layout size.')
    }
    this.engine = new Engine(canvas, !lanka, { stencil: false, preserveDrawingBuffer: false, doNotHandleContextLost: false })
    if (this.engine.webGLVersion < 2) {
      this.engine.dispose()
      throw new Error('This build requires WebGL 2.')
    }
    this.engine.resize()
    const gl = canvas.getContext('webgl2')
    if (!gl || !hasCanvasDimensions({ width: gl.drawingBufferWidth, height: gl.drawingBufferHeight })) {
      this.engine.dispose()
      throw new Error('WebGL could not allocate a nonzero arena drawing buffer.')
    }
    this.engine.maxFPS = 60
    this.scene = new Scene(this.engine)
    this.scene.onAfterRenderObservable.add(() => { this.renderedFrames++ })
    this.scene.onNewTextureAddedObservable.add(texture => {
      texture.getInternalTexture()?.onErrorObservable.add(error => {
        this.assetErrors.push(`${texture.name || 'Texture'}: ${error.message ?? 'texture load failed'}`)
      })
    })
    canvas.addEventListener('webglcontextlost', this.handleContextLost)
    canvas.addEventListener('webglcontextrestored', this.handleContextRestored)
    this.instrumentation = new SceneInstrumentation(this.scene)
    this.scene.skipPointerMovePicking = true
    this.scene.skipPointerDownPicking = true
    this.scene.skipPointerUpPicking = true
    this.scene.useRightHandedSystem = true
    this.scene.clearColor = new Color4(.31, .24, .18, 1)
    this.scene.fogMode = Scene.FOGMODE_EXP2
    this.scene.fogColor = new Color3(.27, .19, .126)
    this.scene.fogDensity = .031
    this.scene.ambientColor = new Color3(.56, .46, .35)
    this.camera = new FreeCamera('Fight camera', new Vector3(0, 2.65, 9.2), this.scene)
    this.camera.fov = .59
    this.camera.minZ = .12
    this.camera.maxZ = 92
    const fill = new HemisphericLight('Skylight', new Vector3(-.25, 1, .2), this.scene)
    fill.intensity = 1.02
    fill.diffuse = new Color3(.86, .84, .77)
    fill.groundColor = new Color3(.41, .33, .26)
    this.sun = new DirectionalLight('Evening sun', new Vector3(.68, -1, -.73), this.scene)
    this.sun.position = new Vector3(-7, 11, 8)
    this.sun.intensity = 2.24
    this.sun.diffuse = new Color3(1, .75, .48)
    this.sun.shadowMinZ = 1
    this.sun.shadowMaxZ = 36
    this.sun.orthoLeft = -10
    this.sun.orthoRight = 10
    this.sun.orthoTop = 6
    this.sun.orthoBottom = -7
    this.sun.autoUpdateExtends = false

    if (lanka) {
      this.lanka = new LankaArena(this.scene)
      this.scene.clearColor = new Color4(.13, .095, .13, 1)
      this.scene.fogColor = new Color3(.33, .25, .28)
      this.scene.fogDensity = .012
      fill.diffuse = new Color3(.59, .68, .91)
      fill.groundColor = new Color3(.48, .31, .25)
      fill.intensity = .83
      this.sun.intensity = 2.33
      this.sun.diffuse = new Color3(1, .74, .49)
    } else {
    const sunDisc = CreateSphere('Sun', { diameter: 5.4, segments: 12 }, this.scene)
    const disk = emissive(this.scene, 'Sun disc', new Color3(1, .65, .32))
    disk.fogEnabled = false
    sunDisc.position.set(-12.5, 9, -30)
    sunDisc.material = disk
    sunDisc.isPickable = false

    const ground = CreateGround('Distant ground', { width: 140, height: 110 }, this.scene)
    const dirt = new StandardMaterial('Volcanic ground', this.scene)
    dirt.diffuseColor = new Color3(.12, .10, .08)
    dirt.specularColor = Color3.Black()
    ground.position.y = -.82
    ground.material = dirt
    ground.isPickable = false
    }

    this.spark = emissive(this.scene, 'Copper sparks', new Color3(1, .32, .057))
    this.shield = emissive(this.scene, 'Guard sparks', new Color3(.42, .83, 1))
    this.bright = emissive(this.scene, 'Spirit sparks', new Color3(1, .73, .28))
    const arrow = (slot: number) => {
      const shaft = CreateCylinder('Kodanda arrow ' + slot, { height: 1, diameter: .026, tessellation: 5 }, this.scene)
      shaft.rotation.z = Math.PI / 2
      shaft.material = this.bright
      shaft.isPickable = false
      shaft.setEnabled(false)
      return shaft
    }
    this.arrows = [arrow(0), arrow(1)]
    if (lanka) {
      const effectVertex = `attribute vec3 position; attribute vec2 uv; uniform mat4 worldViewProjection;
        varying vec2 vUV; void main(){vUV=uv;gl_Position=worldViewProjection*vec4(position,1.);}`
      const streak = CreatePlane('Brahmastra gold wake', { width: 1.55, height: .18 }, this.scene)
      const material = new ShaderMaterial('Brahmastra wake', this.scene, {
        vertexSource: effectVertex,
        fragmentSource: `precision mediump float; varying vec2 vUV;
          void main(){float f=pow(vUV.x,1.5); float d=abs(vUV.y-.5);
          float shell=(1.-smoothstep(.022,.13+vUV.x*.12,d))*f;
          float core=(1.-smoothstep(.025,.085,d))*f;
          gl_FragColor=vec4(1.,.54+.43*core,.12+.73*core,max(.52*shell,core));}`,
      }, { attributes: ['position', 'uv'], uniforms: ['worldViewProjection'], needAlphaBlending: true })
      material.alphaMode = Constants.ALPHA_ADD
      material.backFaceCulling = false
      streak.material = material
      streak.isPickable = false
      streak.setEnabled(false)
      this.trail = streak
      const sword = streak.clone('Ravana blade wake')!
      const slashTexture = new Texture(new URL('weapon-slash.png', lankaRoot).href, this.scene)
      slashTexture.wrapU = slashTexture.wrapV = Texture.CLAMP_ADDRESSMODE
      const slashMaterial = new ShaderMaterial('Kenney blade arc', this.scene, {
        vertexSource: effectVertex,
        fragmentSource: `precision mediump float; varying vec2 vUV; uniform sampler2D slash;
          void main(){vec4 s=texture2D(slash,vUV);gl_FragColor=vec4(1.,.75,.34,s.a*.66);}`,
      }, { attributes: ['position', 'uv'], uniforms: ['worldViewProjection'], samplers: ['slash'], needAlphaBlending: true })
      slashMaterial.setTexture('slash', slashTexture)
      slashMaterial.alphaMode = Constants.ALPHA_ADD
      slashMaterial.backFaceCulling = false
      sword.material = slashMaterial
      sword.scaling.y = 3
      sword.setEnabled(false)
      this.swordTrail = sword
      this.scene.onAfterAnimationsObservable.add(() => this.drawSwordTrail())
      const flash = CreatePlane('Directional impact shards', { size: 1 }, this.scene)
      const contact = new ShaderMaterial('Impact shards', this.scene, {
        vertexSource: effectVertex,
        fragmentSource: `precision mediump float; varying vec2 vUV; uniform float phase; uniform vec3 tint;
          uniform sampler2D star; uniform sampler2D sparks;
          void main(){vec2 uv=(vUV-.5)/( .58 + .65*phase)+.5;
          vec4 core=texture2D(star,uv); vec4 shard=texture2D(sparks,uv);
          float fade=1.-smoothstep(.18,1.,phase);
          float burst=core.a*(1.-smoothstep(.0,.65,phase));
          float streak=shard.a*fade;
          float intensity=max(burst,streak);
          gl_FragColor=vec4(mix(tint,vec3(1.,.97,.87),burst*.85),intensity*fade);}`,
      }, { attributes: ['position', 'uv'], uniforms: ['worldViewProjection', 'phase', 'tint'], samplers: ['star', 'sparks'], needAlphaBlending: true })
      for (const [sampler, file] of [['star', 'hit-star.png'], ['sparks', 'hit-spark.png']]) {
        const texture = new Texture(new URL(file, lankaRoot).href, this.scene)
        texture.wrapU = texture.wrapV = Texture.CLAMP_ADDRESSMODE
        contact.setTexture(sampler, texture)
      }
      contact.alphaMode = Constants.ALPHA_ADD
      flash.material = contact
      flash.isPickable = false
      flash.setEnabled(false)
      this.contactFlash = flash
      this.contactMaterial = contact
    }
    for (let i = 0; i < 40; i++) {
      const mesh = lanka ? CreatePlane('Pooled contact streak', { width: .015, height: .14 }, this.scene)
        : CreateSphere('Pooled spark', { diameter: .09, segments: 4 }, this.scene)
      mesh.material = this.spark
      mesh.isPickable = false
      mesh.setEnabled(false)
      this.particles.push({ mesh, velocity: new Vector3(), age: 0, life: 0 })
    }
    for (let i = 0; i < 13; i++) {
      const mesh = CreateSphere('Airborne ember', { diameter: .022, segments: 4 }, this.scene)
      mesh.material = i % 4 ? this.spark : this.bright
      mesh.isPickable = false
      this.ash.push(mesh)
    }
    for (const x of lanka ? [] : [-7.15, -4.2, 4.2, 7.15]) {
      const z = Math.abs(x) > 5 ? -2.6 : -3.25
      const lobes = Array.from({ length: 4 }, (_, i) => {
        const mesh = CreateSphere('Brazier flame', { diameter: .42 - .052 * i, segments: 7 }, this.scene)
        mesh.material = i % 2 ? this.bright : this.spark
        mesh.isPickable = false
        return mesh
      })
      const ember = CreateSphere('Brazier core', { diameter: .26, segments: 8 }, this.scene)
      ember.position.set(x, 1.04, z)
      ember.scaling.y = 1.4
      ember.material = this.bright
      ember.isPickable = false
      this.flames.push({ lobes, ember, x, z })
      if (Math.abs(x) < 5) {
        const light = new PointLight('Brazier light', new Vector3(x, 1.3, z), this.scene)
        light.diffuse = new Color3(1, .41, .14)
        light.intensity = 2.5
        light.range = 4.6
        this.braziers.push(light)
      }
    }
    this.observer = new ResizeObserver(this.handleResize)
    this.observer.observe(canvas)
    window.addEventListener('resize', this.handleResize)
    window.addEventListener('orientationchange', this.handleResize)
    window.visualViewport?.addEventListener('resize', this.handleResize)
    window.addEventListener('pageshow', this.handleResize)
    document.addEventListener('visibilitychange', this.handleResize)
  }

  async load(match: Combat, settings: Settings) {
    try {
      await this.loadAssets(match, settings)
    } catch (error) {
      this.assetErrors.push(error instanceof Error ? error.message : String(error))
      throw error
    }
  }

  private async loadAssets(match: Combat, settings: Settings) {
    if (this.lanka) {
      const [first, second] = await Promise.all([
        LankaFighter.load(this.scene, match.fighters[0].id),
        match.mode === 'practice' ? undefined : LankaFighter.load(this.scene, match.fighters[1].id),
      ])
      this.lankaActors = [first, second]
      const meshes = [...first.root.getChildMeshes(), ...(second?.root.getChildMeshes() ?? [])]
      const environment = new HDRCubeTexture(new URL('models/studio_small_09.hdr', MODEL_ROOT).href,
        this.scene, 64, false, true, false, true)
      const materials = new Set(meshes.map(mesh => mesh.material))
      for (const material of materials) if (material instanceof PBRMaterial) {
        material.reflectionTexture = environment
        material.environmentIntensity = material.name.startsWith('tripo_node_') ? .42 : .24
        if (material.albedoTexture instanceof Texture) material.albedoTexture.anisotropicFilteringLevel = 8
      }
      const rim = new DirectionalLight('Courtyard bounce on both fighters', new Vector3(-.72, -.26, .45), this.scene)
      rim.diffuse = new Color3(1, .71, .46)
      rim.intensity = .26
      rim.includedOnlyMeshes = meshes
      this.addCasters(first.root)
      if (second) {
        this.addCasters(second.root)
        this.configure(settings)
        return
      }
      const target = new TransformNode('Timber training target', this.scene)
      const wood = new PBRMaterial('Court target hardwood', this.scene)
      wood.albedoTexture = new Texture(new URL('target-wood.webp', lankaRoot).href, this.scene)
      wood.albedoColor = new Color3(.70, .54, .42)
      wood.emissiveColor = new Color3(.035, .022, .012)
      wood.metallic = 0
      wood.roughness = .79
      const post = CreateBox('Target stand', { width: .18, height: 1.4, depth: .21 }, this.scene)
      post.material = wood
      post.parent = target
      post.position.y = .7
      const trim = wood.clone('Target ring brass')
      trim.albedoTexture = null
      trim.albedoColor = new Color3(.48, .28, .126)
      trim.emissiveColor = new Color3(.065, .033, .012)
      trim.metallic = .06
      const foot = CreateBox('Low timber cross brace', { width: .56, height: .10, depth: .33 }, this.scene)
      foot.material = wood
      foot.parent = target
      foot.position.y = .075
      const head = new TransformNode('Practice shield pivot', this.scene)
      head.parent = target
      head.position.y = 1.2
      const face = CreateCylinder('Weathered shield face', { height: .14, diameter: .77, tessellation: 40 }, this.scene)
      face.parent = head
      face.rotation.x = Math.PI / 2
      face.material = wood
      const bands = [.755, .595, .315].map((diameter, index) => {
        const ring = CreateTorus('Brass shield band', { diameter, thickness: index ? .012 : .036, tessellation: 40 }, this.scene)
        ring.position.z = .074
        ring.rotation.x = Math.PI / 2
        return ring
      })
      for (let i = 0; i < 12; i++) {
        const angle = i * Math.PI / 6
        const rivet = CreateSphere('Hammered brass rivet', { diameter: .027, segments: 5 }, this.scene)
        rivet.position.set(Math.cos(angle) * .338, Math.sin(angle) * .338, .078)
        bands.push(rivet)
      }
      const boss = CreateSphere('Shield boss', { diameter: .145, segments: 12 }, this.scene)
      boss.scaling.z = .5
      boss.position.z = .078
      bands.push(boss)
      const hardware = Mesh.MergeMeshes(bands, true, true)!
      hardware.material = trim
      hardware.parent = head
      this.targetHead = head
      this.trainingTarget = target
      this.addCasters(target)
      this.configure(settings)
      return
    }
    const [arena, first, second] = await Promise.all([
      ImportMeshAsync(new URL('prototype-assets/models/lanka.glb', MODEL_ROOT).href, this.scene),
      model(this.scene, match.fighters[0].id),
      model(this.scene, match.fighters[1].id),
    ])
    for (const mesh of arena.meshes) {
      mesh.receiveShadows = true
      mesh.isPickable = false
      mesh.freezeWorldMatrix()
    }
    const stone = new Texture(new URL('prototype-assets/art/basalt.webp', MODEL_ROOT).href, this.scene)
    stone.anisotropicFilteringLevel = 4
    for (const mesh of arena.meshes) {
      const material = mesh.material
      if (material instanceof PBRMaterial && (material.name.startsWith('Basalt ') || material.name === 'Deep basalt')) {
        material.albedoTexture = stone
      }
    }
    this.fighters = [first, second]
    for (const fighter of this.fighters) this.addCasters(fighter.root)
    this.configure(settings)
  }

  private addCasters(root: TransformNode) {
    for (const child of root.getChildMeshes()) {
      child.isPickable = false
      if (child instanceof Mesh && child.getTotalVertices()) this.shadowCasters.push(child)
    }
  }

  configure(settings: Settings) {
    this.currentSettings = settings
    this.pixelRatio = window.devicePixelRatio || 1
    const tiers = {
      low: { ratio: .9, lankaRatio: .95, particles: 5, shadow: 0 },
      medium: { ratio: 1.35, lankaRatio: 1.35, particles: 10, shadow: 512 },
      high: { ratio: 1.65, lankaRatio: 1.85, particles: 15, shadow: 1024 },
      ultra: { ratio: 2, lankaRatio: 3, particles: 23, shadow: 1536 },
    }
    const preset = settings.quality === 'auto' ? 'low' : settings.quality
    const tier = tiers[preset]
    const ratio = this.lanka ? (settings.quality === 'auto' ? 1.60 : tier.lankaRatio) : tier.ratio
    this.scaleLimit = Math.min(window.devicePixelRatio || 1, ratio) * settings.resolution
    this.adaptiveResolution = Boolean(this.lanka && settings.quality === 'auto')
    this.setRenderScale(this.adaptiveResolution ? Math.min(1.15, this.scaleLimit) : this.scaleLimit)
    this.particleCount = tier.particles
    this.lanka?.quality(preset)
    this.braziers.forEach(light => light.setEnabled(preset !== 'low'))
    this.ash.forEach((mesh, i) => mesh.setEnabled(i < this.particleCount))
    this.shadow?.dispose()
    this.shadow = undefined
    if (tier.shadow) {
      this.shadow = new ShadowGenerator(tier.shadow, this.sun)
      this.shadow.usePercentageCloserFiltering = true
      this.shadow.bias = .0007
      this.shadow.normalBias = .025
      this.shadow.darkness = .29
      for (const mesh of this.shadowCasters) this.shadow.addShadowCaster(mesh, false)
    }
  }

  get fps() { return this.engine.getFps() }
  get renderedFrameCount() { return this.renderedFrames }
  get drawCalls() { return this.instrumentation.drawCallsCounter.current }
  get fighterPresentation() { return this.lankaActors?.filter(Boolean).map(actor => actor!.presentation) ?? [] }
  get resolutionScale() { return this.renderScale }
  get renderSize() { return `${this.engine.getRenderWidth()} × ${this.engine.getRenderHeight()}` }

  get diagnostics() {
    return graphicsSnapshot(this.engine, this.canvas, this.renderedFrames, this.drawCalls, this.contextErrors, this.assetErrors)
  }

  async presentInitialFrame(match: Combat) {
    await this.scene.whenReadyAsync()
    this.resizeCanvas()
    this.draw(match, 0)
    const visible = (root: TransformNode | undefined) =>
      Boolean(root?.getChildMeshes().some(mesh =>
        mesh.isEnabled() && mesh.isVisible && mesh.visibility > 0 && mesh.getTotalVertices() > 0 &&
        mesh.isReady(true) && this.camera.isInFrustum(mesh)))
    const fightersVisible = this.lankaActors
      ? visible(this.lankaActors[0].root) &&
        (this.lankaActors[1] ? visible(this.lankaActors[1].root) : visible(this.trainingTarget))
      : Boolean(this.fighters?.every(fighter => visible(fighter.root)))
    const snapshot = this.diagnostics
    if (!hasRenderedInitialFrame({
      canvas: snapshot.canvas.css,
      engine: snapshot.canvas.engine,
      drawingBuffer: snapshot.canvas.drawingBuffer,
      renderedFrames: this.renderedFrames,
      drawCalls: this.drawCalls,
      fightersVisible,
    })) {
      throw new Error(`The first arena frame was not drawable: ${formatGraphicsSnapshot(snapshot)}`)
    }
    this.initialFrameReady = true
  }

  onGraphicsRestored(callback: () => void) {
    this.engine.onContextRestoredObservable.add(callback)
  }

  private setRenderScale(scale: number) {
    this.renderScale = scale
    this.engine.setHardwareScalingLevel(1 / scale)
  }

  private adjustRenderScale(seconds: number) {
    this.measuredTime += seconds
    this.measuredFrames++
    if (this.measuredTime < 1) return
    const fps = this.measuredFrames / this.measuredTime
    this.measuredTime = this.measuredFrames = 0
    this.stableSamples = fps >= 55 ? this.stableSamples + 1 : 0
    this.slowSamples = fps < 44 ? this.slowSamples + 1 : 0
    const minimum = Math.min(this.scaleLimit, 1)
    if (this.slowSamples >= 2 && this.renderScale > minimum) {
      this.slowSamples = 0
      this.setRenderScale(Math.max(minimum, this.renderScale * (fps < 28 ? .86 : .94)))
    } else if (this.stableSamples >= 6 && this.renderScale < this.scaleLimit) {
      this.stableSamples = 0
      this.setRenderScale(Math.min(this.scaleLimit, this.renderScale + .06))
    }
  }

  play(callback: (seconds: number) => void) {
    if (!this.initialFrameReady) throw new Error('Combat cannot start before both fighters render into the arena.')
    this.stop()
    this.measuredTime = this.measuredFrames = this.stableSamples = this.slowSamples = 0
    let lastFrame: number | undefined
    this.engine.runRenderLoop(() => {
      if (!this.hasDrawableSurface()) return
      const now = performance.now()
      const elapsed = lastFrame === undefined ? 0 : (now - lastFrame) / 1000
      lastFrame = now
      if (this.adaptiveResolution && elapsed > 0) this.adjustRenderScale(elapsed)
      callback(Math.max(0, elapsed))
    })
  }

  stop() {
    this.engine.stopRenderLoop()
  }

  private hasDrawableSurface() {
    const rect = this.canvas.getBoundingClientRect()
    const gl = this.canvas.getContext('webgl2')
    const available = !document.hidden &&
      hasCanvasDimensions({ width: rect.width, height: rect.height }) &&
      hasCanvasDimensions({ width: this.engine.getRenderWidth(), height: this.engine.getRenderHeight() }) &&
      Boolean(gl && !gl.isContextLost() && hasCanvasDimensions({
        width: gl.drawingBufferWidth,
        height: gl.drawingBufferHeight,
      }))
    if (!available && !this.surfaceUnavailable) this.contextErrors.push('Combat render loop paused because the canvas or drawing buffer has no size.')
    this.surfaceUnavailable = !available
    return available
  }

  private scheduleResize() {
    cancelAnimationFrame(this.resizeFrame)
    this.resizeFrame = requestAnimationFrame(() => {
      this.resizeFrame = requestAnimationFrame(() => this.resizeCanvas())
    })
  }

  private resizeCanvas() {
    const rect = this.canvas.getBoundingClientRect()
    if (document.hidden || !hasCanvasDimensions({ width: rect.width, height: rect.height })) return
    const pixelRatio = window.devicePixelRatio || 1
    if (pixelRatio !== this.pixelRatio && this.currentSettings) this.configure(this.currentSettings)
    else this.engine.resize()
  }

  dispose() {
    cancelAnimationFrame(this.resizeFrame)
    this.observer.disconnect()
    window.removeEventListener('resize', this.handleResize)
    window.removeEventListener('orientationchange', this.handleResize)
    window.visualViewport?.removeEventListener('resize', this.handleResize)
    window.removeEventListener('pageshow', this.handleResize)
    document.removeEventListener('visibilitychange', this.handleResize)
    this.canvas.removeEventListener('webglcontextlost', this.handleContextLost)
    this.canvas.removeEventListener('webglcontextrestored', this.handleContextRestored)
    this.stop()
    this.instrumentation.dispose()
    this.engine.dispose()
  }

  impact(hit: Hit) {
    this.shake = hit.type === 'block' ? .032 : hit.damage > 20 ? .09 : .053
    if (this.contactFlash && this.contactMaterial) {
      const ultimate = hit.strike === 'special'
      this.contactTime = 0
      this.contactLifetime = ultimate ? .31 : .15
      this.contactFlash.setEnabled(true)
      this.contactFlash.position.set(hit.x, hit.y, .28)
      this.contactFlash.scaling.setAll(ultimate ? 1.65 : hit.strike === 'punch' ? .68 : .93)
      this.contactFlash.rotation.z = ultimate ? -.2 : hit.strike === 'punch' ? .25 : -.45
      this.contactMaterial.setColor3('tint', hit.type === 'block' ? new Color3(.67, .79, 1) : new Color3(1, .49, .12))
      this.contactMaterial.setFloat('phase', 0)
    }
    const tint = hit.type === 'block' ? this.shield : hit.strike === 'special' ? this.bright : this.spark
    for (let i = 0; i < this.particleCount; i++) {
      const p = this.particles[this.cursor++ % this.particles.length]
      p.age = 0
      p.life = .19 + Math.random() * .27
      p.mesh.position.set(hit.x, hit.y, .12)
      p.velocity.set((Math.random() - .5) * 5.2, .8 + Math.random() * 3.1, (Math.random() - .5) * 3.4)
      if (this.lanka) p.mesh.rotation.z = -Math.atan2(p.velocity.x, p.velocity.y)
      p.mesh.material = tint
      p.mesh.setEnabled(true)
    }
  }

  draw(match: Combat, seconds: number) {
    if (!this.fighters && !this.lankaActors) return
    this.time += seconds
    if (this.contactFlash?.isEnabled() && this.contactMaterial) {
      this.contactMaterial.setFloat('phase', this.contactTime / this.contactLifetime)
      this.contactTime += Math.min(seconds, .06)
      if (this.contactTime >= this.contactLifetime) this.contactFlash.setEnabled(false)
    }
    const [first, second] = match.fighters
    let zoom = 0
    if (this.lankaActors) {
      this.lankaActors[0].draw(first, seconds, first.id === 'rama' ? match.arrow : null, match.roundWinner === 0, match.roundWinner === 1)
      this.lankaActors[1]?.draw(second, seconds, second.id === 'rama' ? match.arrow : null, match.roundWinner === 1, match.roundWinner === 0)
      this.trainingTarget?.position.set(second.x, 0, 0)
      if (this.targetHead) this.targetHead.rotation.y = .08 + second.dir * Math.min(1, second.stagger / 21) * .21
      zoom = this.ultimateEffects(match)
      this.lanka?.update(this.time, this.cameraX, first.x, first.y, second.x, second.y)
    } else if (this.fighters) {
      this.pose(this.fighters[0], first, match.frame)
      this.pose(this.fighters[1], second, match.frame)
      this.drawArrow(this.arrows[0], first)
      this.drawArrow(this.arrows[1], second)
    }
    const targetX = (first.x + second.x) * .5
    this.cameraX += (targetX - this.cameraX) * Math.min(1, seconds * 5)
    const aspect = this.engine.getRenderWidth() / Math.max(1, this.engine.getRenderHeight())
    const duel = Boolean(this.lankaActors?.[1])
    const fit = (Math.abs(first.x - second.x) + (duel ? 3.85 : 3.3)) / (.55 * Math.max(.55, aspect))
    const proximity = Math.max(0, Math.min(1, (2.5 - Math.abs(first.x - second.x)) / 1.6))
    const sword = this.lanka && match.fighters.find(fighter => fighter.id === 'ravana' && fighter.move?.kind === 'special')?.move
    const overhead = match.roundWinner !== null ? .65 : sword ? Math.sin(Math.min(1, sword.frame / 68) * Math.PI) : 0
    const targetZ = Math.max(this.lanka ? 6.55 - (duel ? .48 : .82) * proximity - zoom + overhead * .95 : 8.45, fit)
    if (!this.cameraReady && this.lanka) {
      this.cameraX = targetX
      this.camera.position.z = targetZ
      this.cameraReady = true
    }
    this.camera.position.z += (targetZ - this.camera.position.z) * Math.min(1, seconds * 4)
    this.shake *= Math.pow(.005, seconds)
    this.camera.position.set(this.cameraX + Math.sin(this.time * 115) * this.shake,
      this.lanka ? 2.23 - zoom * .13 + overhead * .37 : 2.9, Math.max(this.camera.position.z, fit * .95))
    this.camera.setTarget(new Vector3(this.cameraX, this.lanka ? (duel ? 1.4 : 1.28) + overhead * .34 : 1.65, 0))

    for (const p of this.particles) {
      if (!p.mesh.isEnabled()) continue
      p.age += seconds
      if (p.age >= p.life) {
        p.mesh.setEnabled(false)
        continue
      }
      p.velocity.y -= 7 * seconds
      p.mesh.position.addInPlaceFromFloats(p.velocity.x * seconds, p.velocity.y * seconds, p.velocity.z * seconds)
      p.mesh.scaling.setAll(1.45 * (1 - p.age / p.life))
    }
    for (const { lobes, ember, x, z } of this.flames) {
      const t = this.time * 8 + x
      for (let i = 0; i < lobes.length; i++) {
        const mesh = lobes[i]
        mesh.position.set(x + .11 * Math.sin(t + i * 2), 1.05 + i * .078, z + .06 * Math.cos(t + i))
        mesh.scaling.set(.70, 1.08 + .56 * Math.sin(t + i), .72)
        mesh.rotation.z = .24 * Math.sin(t + i * 2)
      }
      ember.scaling.x = 1 + .13 * Math.sin(t)
    }
    for (let i = 0; i < Math.min(this.ash.length, this.particleCount); i++) {
      const t = this.time * (.35 + (i % 3) * .09) + i * 2.81
      this.ash[i].position.set(Math.sin(i * 6.65 + t * .33) * 10, .15 + t % 4.4, -1.74 - i % 5)
    }
    this.scene.render()
  }

  private ultimateEffects(match: Combat) {
    const fighter = match.fighters.find(f => f.move?.kind === 'special')
    const active = Boolean(fighter)
    if (active && !this.lastUltimate) this.shake = .018
    this.lastUltimate = active
    const arrow = match.arrow
    const phase = fighter?.move?.frame ?? 0
    this.trail?.setEnabled(Boolean(arrow))
    if (arrow && this.trail) {
      this.trail.position.set(arrow.x - arrow.direction * .71, arrow.y, .115)
      this.trail.rotation.z = arrow.direction === 1 ? 0 : Math.PI
    }
    return fighter?.id === 'rama' ? Math.sin(Math.min(1, phase / 82) * Math.PI) * .41 : 0
  }

  private drawSwordTrail() {
    if (!this.swordTrail) return
    const tip = this.lankaActors?.[0].swordTip() ?? this.lankaActors?.[1]?.swordTip()
    if (!tip) {
      this.lastSwordTip = undefined
      this.swordTrail.setEnabled(false)
      return
    }
    const before = this.lastSwordTip
    if (before) {
      const dx = tip.x - before.x
      const dy = tip.y - before.y
      const length = Math.hypot(dx, dy)
      this.swordTrail.setEnabled(length > .04)
      this.swordTrail.position.set((tip.x + before.x) / 2, (tip.y + before.y) / 2, Math.max(tip.z, before.z) + .07)
      this.swordTrail.rotation.z = Math.atan2(dy, dx)
      this.swordTrail.scaling.x = Math.min(1.4, length / 1.55)
    }
    this.swordHistory.copyFrom(tip)
    this.lastSwordTip = this.swordHistory
  }

  private drawArrow(mesh: Mesh, fighter: Fighter) {
    const move = fighter.move
    if (fighter.id !== 'rama' || !move || (move.kind !== 'weapon' && move.kind !== 'special')) {
      mesh.setEnabled(false)
      return
    }
    const data = roster.rama.attacks[move.kind]
    const travel = (move.frame - data.startup + 1) / (data.active + 3)
    mesh.setEnabled(!move.contacted && travel > 0 && travel < 1)
    mesh.position.set(fighter.x + fighter.dir * (.54 + travel * data.reach), move.kind === 'special' ? 1.03 : 1.49, .13)
    mesh.scaling.set(move.kind === 'special' ? 2.7 : 1, move.kind === 'special' ? 1.7 : .65, 1)
  }

  private pose(model: Model, f: Fighter, frame: number) {
    const idle = Math.sin(frame * .085)
    const pace = Math.sin(frame * .235) * Math.abs(f.motion)
    const pose: Pose = {
      Hips: [0, 0, 0], Torso: [.035, -.12, 0], Head: [-.03, .14, 0],
      ArmL: [-.45 + .35 * pace, -.15, -.25], ArmR: [-.59 - .35 * pace, .12, .24],
      ElbowL: [-.82, .15, 0], ElbowR: [-.94, -.12, 0],
      LegL: [pace * .69 - .06, .035, -.09], LegR: [-pace * .69 + .10, -.04, .08],
      KneeL: [Math.max(0, -pace) * .55 + .12, 0, 0], KneeR: [Math.max(0, pace) * .55 + .12, 0, 0],
    }
    let drop = -.027 + idle * .013 + Math.abs(pace) * .035
    let lean = 0
    if (f.crouch || f.guard) {
      limbs(pose, 'L', -1.12, -1.35)
      limbs(pose, 'R', -1.05, -1.33)
      pose.Head[0] = .14
      if (f.crouch) {
        drop = -.34
        pose.Torso[0] = .38
        pose.LegL[0] = -1.12
        pose.LegR[0] = -.99
        pose.KneeL[0] = 1.65
        pose.KneeR[0] = 1.5
      }
    }
    if (f.y > 0) {
      pose.LegL[0] = -.57
      pose.LegR[0] = .22
      pose.KneeL[0] = 1
      pose.KneeR[0] = .58
    }
    if (f.dodge) {
      drop = -.19
      lean = -.45 * f.dodgeDir * f.dir
      pose.LegL[0] = -.42
      pose.KneeL[0] = .98
      pose.LegR[0] = -.47
      pose.KneeR[0] = .94
    }
    if (f.move) {
      const { kind, frame: elapsed } = f.move
      const { startup, active, recovery } = roster[f.id].attacks[kind]
      const charge = Math.min(1, elapsed / startup)
      const extension = elapsed < startup ? Math.pow(charge, 4) : elapsed < startup + active ? 1 :
        Math.max(0, 1 - (elapsed - startup - active) / recovery)
      const windup = elapsed < startup ? Math.sin(charge * Math.PI) : 0
      pose.Torso[1] = -.12 - windup * .57 + extension * .62
      if (kind === 'kick' || kind === 'heavy') {
        pose.LegR[0] = (kind === 'heavy' ? -1.17 : -1.66) * extension + .45 * windup
        pose.LegR[2] = .44 * extension
        pose.KneeR[0] = .22 + windup * 1.15
        pose.Torso[0] = -.31 * extension
        if (kind === 'heavy') drop = -.21 * extension
      } else if (kind === 'punch') {
        limbs(pose, 'R', -.65 - .89 * extension + .53 * windup, -.88 + .78 * extension)
        pose.Torso[0] = .19 * extension
      } else if (f.id === 'rama') {
        limbs(pose, 'L', -1.35 - .23 * extension, -.45 + .36 * extension)
        limbs(pose, 'R', -1.10 - .42 * extension, -1.82 * windup - .33)
        pose.ArmR[2] = .63 * windup + .21
        pose.Torso[1] = .38 - .71 * extension
      } else {
        limbs(pose, 'R', -.76 - .84 * extension - 1.58 * windup, -.76 + .59 * extension)
        pose.ArmR[2] = .33 + .67 * windup - .80 * extension
        pose.Torso[0] = .27 * extension
      }
    }
    if (f.knockdown) {
      const fall = Math.min(1, f.knockdown / 13)
      drop = -.66 * fall
      lean = -1.38 * fall
      pose.ArmL[2] = -.77 * fall
      pose.ArmR[2] = .71 * fall
    } else if (f.stagger && !f.move) {
      lean = -.28 * Math.min(1, f.stagger / 12)
      pose.Head[0] = -.21
    }
    if (!f.hp && !f.knockdown) {
      drop = -.66
      lean = -1.38
    }
    pose.Hips[0] = lean
    model.root.position.set(f.x, f.y, 0)
    model.root.rotation.y = f.dir * Math.PI / 2 - f.dir * .34
    model.joints.Hips.position.y = model.hipsHeight + drop
    for (const name of joints) model.joints[name].rotation.set(...pose[name])
  }
}
