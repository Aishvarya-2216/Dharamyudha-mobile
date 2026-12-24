import { configureTextureDecoder } from './texture-decoder'
import './viewer.css'
import { Engine } from '@babylonjs/core/Engines/engine'
import { SceneInstrumentation } from '@babylonjs/core/Instrumentation/sceneInstrumentation'
import { Scene } from '@babylonjs/core/scene'
import { ArcRotateCamera } from '@babylonjs/core/Cameras/arcRotateCamera'
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight'
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight'
import { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator'
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { CreateGround } from '@babylonjs/core/Meshes/Builders/groundBuilder'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { HDRCubeTexture } from '@babylonjs/core/Materials/Textures/hdrCubeTexture'
import { ImageProcessingConfiguration } from '@babylonjs/core/Materials/imageProcessingConfiguration'
import { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { ImportMeshAsync } from '@babylonjs/core/Loading/sceneLoader'
import { GLTFLoaderAnimationStartMode } from '@babylonjs/loaders/glTF/glTFFileLoader'
import { keepRamaAnimationsInPlace, suppliedRamaFile } from './lanka-fighter'
import { loadCombatClips } from './combat-clips'
import '@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent'
import '@babylonjs/loaders/glTF/2.0/glTFLoader'
import '@babylonjs/loaders/glTF/2.0/Extensions/EXT_texture_webp'
import { onNativePause } from './platform'
import { startOfflineSupport } from './offline'
import { formatGraphicsSnapshot, graphicsSnapshot, hasCanvasDimensions, waitForCanvasLayout } from './graphics-diagnostics'

const canvas = document.querySelector<HTMLCanvasElement>('#rama-view')!
const status = document.querySelector<HTMLElement>('#viewer-status')!
const quality = document.querySelector<HTMLSelectElement>('#quality')!
const views = [...document.querySelectorAll<HTMLButtonElement>('[data-view]')]
const clips = [...document.querySelectorAll<HTMLButtonElement>('[data-animation]')]
const graphicsDetails = document.querySelector<HTMLDetailsElement>('#graphics-diagnostics')!
const graphicsReport = document.querySelector<HTMLElement>('#graphics-report')!
const rotateScreen = document.querySelector<HTMLElement>('#rotate-device')!
const landscapeQuery = window.matchMedia('(orientation: landscape)')
const menuTabs = [...document.querySelectorAll<HTMLButtonElement>('[role="tab"]')]
const menuPanels = menuTabs.map(tab => document.getElementById(tab.getAttribute('aria-controls')!)!)
const contextErrors: string[] = []
const assetErrors: string[] = []
let diagnosticsEngine: Engine | undefined
let renderedFrames = 0
let drawCalls = 0
let displayReady = false
let contextLost = false
let resizeFrame = 0

function requestLandscapeLock() {
  const orientation = window.screen.orientation as ScreenOrientation & { lock?: (value: 'landscape') => Promise<void> }
  if (orientation?.lock) void orientation.lock('landscape').catch(() => {})
}

function updateOrientation() {
  rotateScreen.hidden = landscapeQuery.matches
}

function selectMenuTab(active: HTMLButtonElement) {
  menuTabs.forEach((tab, index) => {
    const selected = tab === active
    tab.setAttribute('aria-selected', String(selected))
    tab.tabIndex = selected ? 0 : -1
    menuPanels[index].hidden = !selected
  })
}

menuTabs.forEach(tab => tab.addEventListener('click', () => selectMenuTab(tab)))
landscapeQuery.addEventListener('change', updateOrientation)
window.addEventListener('orientationchange', updateOrientation)
window.addEventListener('resize', updateOrientation)
window.visualViewport?.addEventListener('resize', updateOrientation)
window.screen.orientation?.addEventListener('change', updateOrientation)
document.addEventListener('click', event => {
  if ((event.target as Element).closest('button, a')) requestLandscapeLock()
}, { capture: true })
for (const type of ['gesturestart', 'gesturechange', 'gestureend']) {
  document.addEventListener(type, event => event.preventDefault(), { passive: false })
}
document.querySelector('#orientation-lock')?.addEventListener('click', requestLandscapeLock)
updateOrientation()

function updateGraphicsReport() {
  if (!diagnosticsEngine) return
  graphicsReport.textContent = formatGraphicsSnapshot(
    graphicsSnapshot(diagnosticsEngine, canvas, renderedFrames, drawCalls, contextErrors, assetErrors),
  )
}

window.setInterval(() => {
  if (graphicsDetails.open) updateGraphicsReport()
}, 500)

function select(buttons: HTMLButtonElement[], active: HTMLButtonElement) {
  for (const button of buttons) button.setAttribute('aria-pressed', String(button === active))
}

interface BowMount {
  socket: string
  position?: [number, number, number]
  rotation?: [number, number, number]
  scale?: number
}

async function loadCandidateBow(scene: Scene, base: URL, skeletons: Awaited<ReturnType<typeof ImportMeshAsync>>['skeletons']) {
  const response = await fetch(new URL('models/rama-candidate-bow.json', base))
  if (!response.ok || !response.headers.get('content-type')?.includes('json')) {
    throw new Error('The candidate bow mount could not be loaded.')
  }
  const { socket, position, rotation, scale = 1 } = await response.json() as BowMount
  const transform = skeletons
    .map(skeleton => skeleton.bones[skeleton.getBoneIndexByName(socket)]?.getTransformNode())
    .find(Boolean)
  if (!transform) throw new Error('The candidate bow socket was not found on the rig.')
  const bow = await ImportMeshAsync(new URL('models/rama-candidate-bow.glb', base).href, scene)
  const mount = new TransformNode('Kodanda mount', scene)
  mount.parent = transform
  if (position) mount.position.copyFromFloats(...position)
  if (rotation) mount.rotation.copyFromFloats(...rotation)
  mount.scaling.setAll(scale)
  for (const mesh of bow.meshes) {
    if (!mesh.parent) mesh.parent = mount
    mesh.isPickable = false
  }
  return bow.meshes
}

async function showRama() {
  status.hidden = false
  status.textContent = 'Preparing the graphics canvas…'
  await waitForCanvasLayout(canvas)
  const engine = new Engine(canvas, true, { stencil: false, preserveDrawingBuffer: false })
  if (engine.webGLVersion < 2) {
    engine.dispose()
    throw new Error('Open this preview in a browser with WebGL 2 enabled.')
  }
  engine.resize()
  const gl = canvas.getContext('webgl2')
  if (!gl || !hasCanvasDimensions({ width: gl.drawingBufferWidth, height: gl.drawingBufferHeight })) {
    engine.dispose()
    throw new Error('WebGL could not allocate a nonzero character-viewer drawing buffer.')
  }
  diagnosticsEngine = engine
  status.textContent = 'Loading character assets…'
  let pixelRatio = window.devicePixelRatio || 1
  let renderCallback: (() => void) | undefined
  let fitFullBody: (() => void) | undefined
  let selectedView = 'front'
  function resizeCanvas() {
    const rect = canvas.getBoundingClientRect()
    if (document.hidden || !hasCanvasDimensions({ width: rect.width, height: rect.height })) return
    const nextPixelRatio = window.devicePixelRatio || 1
    if (nextPixelRatio !== pixelRatio) {
      pixelRatio = nextPixelRatio
      setQuality()
    } else {
      engine.resize()
    }
    if (['front', 'side', 'rear'].includes(selectedView)) fitFullBody?.()
  }
  function scheduleResize() {
    cancelAnimationFrame(resizeFrame)
    resizeFrame = requestAnimationFrame(() => {
      resizeFrame = requestAnimationFrame(resizeCanvas)
    })
  }
  configureTextureDecoder(engine)
  engine.maxFPS = 60
  const scene = new Scene(engine)
  const instrumentation = new SceneInstrumentation(scene)
  scene.onAfterRenderObservable.add(() => {
    renderedFrames++
    drawCalls = instrumentation.drawCallsCounter.current
    if (displayReady && !contextLost) status.hidden = true
  })
  scene.onNewTextureAddedObservable.add(texture => {
    texture.getInternalTexture()?.onErrorObservable.add(error => {
      assetErrors.push(`${texture.name || 'Texture'}: ${error.message ?? 'texture load failed'}`)
      updateGraphicsReport()
    })
  })
  engine.onContextRestoredObservable.add(() => {
    contextLost = false
    contextErrors.push('WebGL context restored')
    status.hidden = false
    status.textContent = 'WebGL restored; waiting for the next rendered frame…'
    scheduleResize()
    if (renderCallback && !document.hidden) engine.runRenderLoop(renderCallback)
  })
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault()
    contextLost = true
    const detail = (event as WebGLContextEvent).statusMessage
    contextErrors.push(`WebGL context lost${detail ? `: ${detail}` : ''}`)
    status.hidden = false
    status.textContent = 'Graphics paused while WebGL reconnects.'
    updateGraphicsReport()
  })
  canvas.addEventListener('webglcontextrestored', () => {
    scheduleResize()
  })
  scene.useRightHandedSystem = true
  scene.clearColor = new Color4(.085, .092, .125, 1)
  scene.fogMode = Scene.FOGMODE_EXP2
  scene.fogColor = new Color3(.085, .092, .125)
  scene.fogDensity = .14
  scene.skipPointerMovePicking = true
  scene.skipPointerDownPicking = true
  scene.skipPointerUpPicking = true
  const camera = new ArcRotateCamera('Studio camera', Math.PI / 2, Math.PI / 2.06, 3.91, new Vector3(0, .98, 0), scene)
  camera.fov = .57
  camera.minZ = .035
  camera.maxZ = 52
  camera.lowerRadiusLimit = .26
  camera.upperRadiusLimit = 10
  camera.lowerBetaLimit = .46
  camera.upperBetaLimit = 2.05
  camera.wheelDeltaPercentage = .024
  camera.pinchDeltaPercentage = .012
  camera.panningSensibility = 0
  camera.attachControl(canvas, true)

  const fill = new HemisphericLight('Cool studio fill', new Vector3(.4, 1, .52), scene)
  fill.diffuse = new Color3(.84, .88, 1)
  fill.groundColor = new Color3(.32, .25, .24)
  fill.intensity = 1.12
  const key = new DirectionalLight('Warm key', new Vector3(.52, -.91, -.72), scene)
  key.position.set(-3, 5, 4)
  key.intensity = 2.42
  key.diffuse = new Color3(1, .93, .85)
  const rim = new DirectionalLight('Cool rim', new Vector3(-.35, -.46, .82), scene)
  rim.intensity = 1.7
  rim.diffuse = new Color3(.58, .72, 1)

  const floor = CreateGround('Studio floor', { width: 45, height: 45 }, scene)
  const floorMat = new StandardMaterial('Charcoal floor', scene)
  floorMat.diffuseColor = new Color3(.108, .092, .104)
  floorMat.specularColor = Color3.Black()
  floor.material = floorMat
  floor.position.y = -.017
  floor.receiveShadows = true

  const base = new URL(import.meta.env.BASE_URL, document.baseURI)
  const options = new URLSearchParams(location.search)
  const mode = options.get('rama')
  const candidate = mode === 'candidate' || mode === 'lod'
  const supplied = mode === null || mode === 'supplied'
  const reviewNote = document.querySelector('.review-note')
  if (reviewNote && !supplied) reviewNote.textContent = candidate ? 'Candidate · approval pending' : 'Earlier Rama study · unapproved'
  const filename = mode === 'lod' ? 'rama-candidate-lod.glb' : candidate ? 'rama-candidate.glb' : supplied ? 'lanka/' + suppliedRamaFile : 'rama-review.glb'
  if (candidate || supplied) {
    scene.environmentTexture = new HDRCubeTexture(new URL('models/studio_small_09.hdr', base).href, scene, 128, false, true, false, true)
    scene.environmentIntensity = .8
    scene.imageProcessingConfiguration.toneMappingEnabled = true
    scene.imageProcessingConfiguration.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_ACES
    fill.intensity = .4
    key.intensity = 1.35
    rim.intensity = .65
  }
  const asset = await ImportMeshAsync(new URL('models/' + filename, base).href, scene, {
    pluginOptions: { gltf: { animationStartMode: GLTFLoaderAnimationStartMode.NONE } },
  })
  if (supplied) keepRamaAnimationsInPlace(asset.animationGroups)
  const weapon = candidate
    ? (options.get('bow') === '1' ? await loadCandidateBow(scene, base, asset.skeletons) : [])
    : supplied
      ? [...asset.transformNodes, ...asset.meshes].filter(node =>
        ['Kodanda_Bow_Socket', 'Kodanda_Arrow_Pose', 'Kodanda_String_Upper', 'Kodanda_String_Lower'].includes(node.name))
      : asset.meshes.filter(mesh => mesh.name.startsWith('Kodanda'))
  const sceneMeshes = candidate ? [...asset.meshes, ...weapon.filter(node => node instanceof AbstractMesh)] : asset.meshes
  fitFullBody = () => {
    const visible = asset.meshes.filter(mesh => mesh.isVisible && mesh.getTotalVertices() > 0)
    if (!visible.length) return
    let minX = Infinity, minY = Infinity, minZ = Infinity
    let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity
    for (const mesh of visible) {
      mesh.computeWorldMatrix(true)
      const bounds = mesh.getBoundingInfo().boundingBox
      minX = Math.min(minX, bounds.minimumWorld.x)
      minY = Math.min(minY, bounds.minimumWorld.y)
      minZ = Math.min(minZ, bounds.minimumWorld.z)
      maxX = Math.max(maxX, bounds.maximumWorld.x)
      maxY = Math.max(maxY, bounds.maximumWorld.y)
      maxZ = Math.max(maxZ, bounds.maximumWorld.z)
    }
    const aspect = Math.max(engine.getRenderWidth() / Math.max(1, engine.getRenderHeight()), .1)
    const halfFov = camera.fov / 2
    const halfHeight = (maxY - minY) / 2
    const halfWidth = (maxX - minX) / 2
    const halfDepth = (maxZ - minZ) / 2
    const projectedWidth = Math.hypot(halfWidth * Math.sin(camera.alpha), halfDepth * Math.cos(camera.alpha))
    const verticalFit = halfHeight / Math.tan(halfFov)
    const horizontalFit = projectedWidth / (Math.tan(halfFov) * aspect)
    const depthFit = halfDepth
    camera.setTarget(new Vector3((minX + maxX) / 2, (minY + maxY) / 2, (minZ + maxZ) / 2))
    camera.radius = Math.max(verticalFit, horizontalFit, depthFit) * 1.16
  }
  for (const mesh of asset.meshes) mesh.isPickable = false
  const animations = new Map(asset.animationGroups.map(clip => [clip.name, clip]))
  if (supplied) {
    for (const clip of await loadCombatClips(scene, 'rama', [...asset.meshes, ...asset.transformNodes])) animations.set(clip.name, clip)
    for (const [label, clip] of Object.entries({ Idle: 'Fighting Idle', Walk: 'Standing Walk Forward', Attack: 'Cross Punch', Draw: 'Standing Draw Arrow' })) {
      const group = animations.get(clip)
      if (!group) throw new Error('The supplied Rama is missing ' + clip)
      animations.set(label, group)
    }
  }
  for (const button of clips) {
    const name = button.dataset.animation!
    if (animations.has(name)) continue
    if ((name === 'Draw' || ['Body Hit', 'Head Hit', 'Block Impact', 'Victory Salute', 'Recovery'].includes(name)) && !supplied) {
      button.hidden = true
      continue
    }
    if (!candidate && !supplied) throw new Error('Rama animation data is incomplete.')
    button.disabled = name !== 'Neutral'
  }
  if (candidate && !weapon.length) {
    const bowView = views.find(view => view.dataset.view === 'weapon')
    if (bowView) bowView.disabled = true
  }
  const presets = {
    low: { ratio: .64, shadow: 0 }, medium: { ratio: .91, shadow: 512 },
    high: { ratio: 1.2, shadow: 1024 }, ultra: { ratio: 1.55, shadow: 1024 },
  }
  let shadow: ShadowGenerator | undefined
  let maximum = 1
  let scale = 1
  let lowSamples = 0
  let highSamples = 0
  function setScale(ratio: number) {
    scale = ratio
    engine.setHardwareScalingLevel(1 / ratio)
    engine.resize()
  }
  function setQuality() {
    const preset = presets[quality.value as keyof typeof presets] ?? presets.medium
    maximum = Math.min(devicePixelRatio || 1, preset.ratio)
    setScale(maximum)
    shadow?.dispose()
    shadow = undefined
    if (preset.shadow) {
      shadow = new ShadowGenerator(preset.shadow, key)
      shadow.usePercentageCloserFiltering = true
      shadow.normalBias = .014
      shadow.darkness = .25
      if (candidate && (quality.value === 'high' || quality.value === 'ultra')) {
        shadow.useContactHardeningShadow = true
        shadow.contactHardeningLightSizeUVRatio = .025
      }
      for (const mesh of sceneMeshes) if (mesh.getTotalVertices()) shadow.addShadowCaster(mesh, false)
    }
  }
  quality.addEventListener('change', setQuality)
  setQuality()
  const size = new ResizeObserver(scheduleResize)
  size.observe(canvas)
  window.addEventListener('resize', scheduleResize)
  window.addEventListener('orientationchange', scheduleResize)
  window.visualViewport?.addEventListener('resize', scheduleResize)
  window.addEventListener('pageshow', scheduleResize)
  document.addEventListener('visibilitychange', scheduleResize)

  const locations = {
    front: [Math.PI / 2, 1.52, 3.96, 0, .95, 0],
    side: [0, 1.52, 3.96, 0, .95, 0],
    rear: [-Math.PI / 2, 1.52, 3.96, 0, .95, 0],
    face: [1.54, 1.54, supplied ? .72 : .79, 0, 1.64, .06],
    weapon: supplied ? [1.28, 1.56, 4.95, -.32, 1.16, .12] : [1.28, 1.56, 2.83, .35, 1.04, .12],
  }
  let currentClip = 'Neutral'
  for (const button of views) button.addEventListener('click', () => {
    selectedView = button.dataset.view!
    const [theta, beta, radius, x, y, z] = locations[button.dataset.view as keyof typeof locations]
    camera.inertialAlphaOffset = 0
    camera.inertialBetaOffset = 0
    camera.inertialRadiusOffset = 0
    camera.setTarget(new Vector3(x, y, z))
    camera.alpha = theta
    camera.beta = beta
    camera.radius = radius
    if (['front', 'side', 'rear'].includes(selectedView)) fitFullBody?.()
    floor.setEnabled(button.dataset.view !== 'face')
    if (button.dataset.view === 'weapon' && supplied) {
      play('Draw')
      const draw = animations.get('Draw')!
      draw.pause()
      draw.goToFrame(draw.from + (draw.to - draw.from) * .97)
      const selected = clips.find(clip => clip.dataset.animation === 'Draw')
      if (selected) select(clips, selected)
    } else if (button.dataset.view === 'weapon' && currentClip === 'Neutral') {
      if (animations.has('Idle')) {
        play('Idle')
        select(clips, clips.find(clip => clip.dataset.animation === 'Idle')!)
      } else {
        for (const mesh of weapon) mesh.setEnabled(true)
      }
    }
    select(views, button)
  })
  function play(name: string) {
    currentClip = name
    if (name === 'Victory Salute') {
      camera.setTarget(new Vector3(0, 1.12, 0))
      camera.radius = 4.75
    }
    if (name === 'Recovery') {
      camera.setTarget(new Vector3(0, .65, 0))
      camera.radius = 5.3
    }
    for (const node of weapon) node.setEnabled(supplied ? name === 'Draw' : name !== 'Neutral')
    for (const clip of new Set(animations.values())) clip.stop()
    const group = animations.get(name)
    if (group) group.start(true)
    else if (supplied && name === 'Neutral') {
      asset.skeletons.forEach(skeleton => skeleton.returnToRest())
    }
  }
  for (const button of clips) button.addEventListener('click', () => {
    play(button.dataset.animation!)
    if (button.dataset.animation !== 'Idle' && views.some(view => ['face', 'weapon'].includes(view.dataset.view!) && view.getAttribute('aria-pressed') === 'true')) {
      views[0].click()
    }
    select(clips, button)
  })
  const idleName = animations.has('Idle') ? 'Idle' : [...animations.keys()].find(name => /idle|stance/i.test(name)) ?? 'Neutral'
  play(idleName)
  const idleButton = clips.find(clip => clip.dataset.animation === idleName) ?? clips.find(clip => clip.dataset.animation === 'Neutral')
  if (idleButton) select(clips, idleButton)
  fitFullBody()

  let sampleAt = performance.now() + 3000
  const render = () => {
    scene.render()
    const now = performance.now()
    if (now < sampleAt) return
    sampleAt = now + 1800
    const fps = engine.getFps()
    lowSamples = fps < 44 ? lowSamples + 1 : 0
    highSamples = fps > 56 ? highSamples + 1 : 0
    if (lowSamples >= 2 && scale > .54) setScale(Math.max(.54, scale - .12))
    if (highSamples >= 4 && scale < maximum) setScale(Math.min(maximum, scale + .08))
  }
  renderCallback = render
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) engine.stopRenderLoop()
    else engine.runRenderLoop(render)
  })
  // A native interruption stops rendering until the app is visible or the user touches the canvas.
  void onNativePause(() => engine.stopRenderLoop()).catch(console.warn)
  canvas.addEventListener('pointerdown', () => { if (!document.hidden) engine.runRenderLoop(render) })
  engine.runRenderLoop(render)
  await scene.whenReadyAsync()
  await new Promise<void>((resolve, reject) => {
    const timeout = window.setTimeout(() => {
      scene.onAfterRenderObservable.remove(observer)
      reject(new Error('The character viewer did not produce a rendered frame within 10 seconds.'))
    }, 10000)
    const observer = scene.onAfterRenderObservable.addOnce(() => {
      clearTimeout(timeout)
      resolve()
    })
  })
  const snapshot = graphicsSnapshot(engine, canvas, renderedFrames, drawCalls, contextErrors, assetErrors)
  const characterVisible = asset.meshes.some(mesh =>
    mesh.isEnabled() && mesh.isVisible && mesh.visibility > 0 && mesh.getTotalVertices() > 0 &&
    mesh.isReady(true) && camera.isInFrustum(mesh))
  if (contextLost || !hasCanvasDimensions(snapshot.canvas.engine) || !hasCanvasDimensions(snapshot.canvas.drawingBuffer) ||
    !renderedFrames || !drawCalls || !characterVisible) {
    throw new Error(`The character viewer did not submit a visible frame: ${formatGraphicsSnapshot(snapshot)}`)
  }
  displayReady = true
  status.hidden = true
}

void showRama().catch(error => {
  console.error(error)
  assetErrors.push(error instanceof Error ? error.message : String(error))
  updateGraphicsReport()
  if (!diagnosticsEngine) graphicsReport.textContent = JSON.stringify({
    canvas: {
      css: { width: canvas.getBoundingClientRect().width, height: canvas.getBoundingClientRect().height },
      element: { width: canvas.width, height: canvas.height },
    },
    viewport: { width: window.innerWidth, height: window.innerHeight, pixelRatio: window.devicePixelRatio },
    contextErrors,
    assetErrors,
  }, null, 2)
  status.dataset.error = 'true'
  status.textContent = ['candidate', 'lod'].includes(new URLSearchParams(location.search).get('rama') ?? '')
    ? 'This Rama candidate could not be loaded.'
    : 'Rama could not be loaded. Check that WebGL 2 is available.'
  const fallback = document.createElement('a')
  const mode = new URLSearchParams(location.search).get('rama')
  fallback.textContent = mode === 'baseline' ? ' Open the earlier studio still.' : ' Open the supplied Rama studio still.'
  fallback.href = mode === 'baseline' ? './review/rama-front.webp' : './review/rama-supplied.webp'
  status.append(fallback)
})
window.addEventListener('load', () => { void startOfflineSupport().catch(console.warn) })
