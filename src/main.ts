import { enableDevicePerformance } from './device-performance'
import { ultimatePresentationBoundary } from './attack-pose'
import { FixedClock } from './fixed-clock'
import './style.css'
import { Combat, HZ, type Mode, type Fighter } from './combat'
import { Controls } from './controls'
import { Opponent } from './opponent'
import { FightAudio } from './audio'
import { roster, type FighterId } from './roster'
import { readSettings, saveSettings, type QualityPreference } from './settings'
import type { Renderer } from './render'
import { completeChapter, hasNativeHaptics, native, onNativePause, readChapter, vibrateHit } from './platform'
import { prepareOffline, startOfflineSupport } from './offline'
import { formatGraphicsSnapshot, waitForCanvasLayout } from './graphics-diagnostics'

function element<T extends HTMLElement = HTMLElement>(id: string) {
  const result = document.getElementById(id)
  if (!result) throw new Error(`Missing game element: ${id}`)
  return result as T
}

const audio = new FightAudio()
const lankaRules = import.meta.env.PROD || new URLSearchParams(location.search).get('rules') === 'lanka'
const settings = readSettings(lankaRules ? 'auto' : 'medium')
const devicePerformance = enableDevicePerformance()
if (devicePerformance) settings.fps = true
const rules = lankaRules ? 'lanka' : 'prototype'
const controls = new Controls(element('joystick'), element('actions'), rules)

if (lankaRules) {
  document.documentElement.classList.add('lanka-mode')
  document.querySelector('#home [data-nav="story"]')?.remove()
  element('game-title').textContent = 'Court of Lanka'
  const intro = document.querySelector('#home .hero p')
  if (intro) intro.textContent = 'Fight as Rama or Ravana in the Court of Lanka, or practise against the training target.'
  element('enemy-name').textContent = 'Training target'
  const ultimate = element('special')
  if (ultimate.lastChild) ultimate.lastChild.textContent = 'Ultimate'
  element('player-energy').setAttribute('aria-label', 'Player ultimate meter')
  element('enemy-energy').setAttribute('aria-label', 'Opponent ultimate meter')
  element('quality-detail').hidden = false
  element('guide-attacks').textContent = 'Punch and kick'
  element('guide-attacks-detail').textContent = 'Tap Punch or Kick for a jab or front kick. Hold toward for a cross or roundhouse, away for a hook or retreating kick, or up for an uppercut or high kick. Diagonal up jumps across; diagonal down rolls forward or back without extra buttons. Down plus Kick sweeps low. Keyboard J or K.'
  element('guide-guard').textContent = 'Block'
  element('guide-guard-detail').textContent = 'Move away from your opponent to block.'
  element('guide-combos').textContent = 'Ultimate and combos'
  element('guide-combos-detail').textContent = 'After a jab lands, tap Punch again for a cross or Kick for a follow-up. Tap Ultimate or press I when the meter is full. You can queue it during recovery. Once its wind-up commits, low sweeps and enemy ultimates can still interrupt it.'
}
const modal = element('modal')
const header = element('site-header')
const battle = element('battle')
const canvas = element<HTMLCanvasElement>('arena')
const start = element<HTMLButtonElement>('enter-arena')
const resumeButton = element<HTMLButtonElement>('resume')
const reloadArena = element<HTMLButtonElement>('reload-arena')
const graphicsStatus = element('graphics-status')
const rotateScreen = element('rotate-device')
const views = { home: element('home'), select: element('select'), story: element('story'), battle }
const dialogs = {
  loading: element('loading-view'), pause: element('pause-view'), results: element('results-view'),
  settings: element('settings-view'), guide: element('guide-view'),
}
type Screen = keyof typeof views
type Dialog = 'loading' | 'pause' | 'results' | 'settings' | 'guide'
let screen: Screen = 'home'
let dialog: Dialog | null = null
let dialogReturn: Dialog | null = null
let previousFocus: HTMLElement | null = null
let selection: FighterId = 'rama'
let mode: Mode = lankaRules ? 'practice' : 'fight'
let renderer: Renderer | null = null
let match: Combat | null = null
let cpu = new Opponent()
let comingIn = false
let loadingRequest = 0
const clock = new FixedClock(HZ)

let interruptedSign = ''
let interruptedUntil = 0
let displayAt = 0
let chapterComplete = false
let interruptedWhileLoading = false
let graphicsLost = false

function setScreen(next: Screen) {
  screen = next
  for (const key of Object.keys(views) as Screen[]) views[key].hidden = key !== screen
  header.hidden = next === 'battle'
  if (next === 'select') updateSelect()
  if (next === 'story') updateStory()
  if (next !== 'battle') disposeFight()
}

function showDialog(next: Dialog | null) {
  if (!dialog && next) previousFocus = document.activeElement as HTMLElement | null
  dialog = next
  controls.enable(!next && screen === 'battle')
  if (screen === 'battle' && next) {
    clock.reset()
    renderer?.stop()
    if (next !== 'loading') audio.suspend()
  } else if (screen === 'battle' && renderer && match) {
    renderer.play(tick)
  }
  modal.hidden = next === null
  element('hud').inert = Boolean(next)
  for (const panel of [...Object.values(views), header]) panel.inert = Boolean(next)
  for (const name of Object.keys(dialogs) as Dialog[]) dialogs[name].hidden = name !== next
  if (next) {
    modal.setAttribute('aria-label', dialogs[next].querySelector('h2')?.textContent ?? 'Game menu')
    dialogs[next].querySelector<HTMLElement>('button:not([disabled]):not([hidden]), select, input')?.focus()
  } else if (previousFocus?.isConnected && !previousFocus.closest('[hidden]')) {
    previousFocus.focus()
  }
}

function navigate(next: string) {
  if (next === 'home' || next === 'select' || next === 'story') {
    setScreen(next)
    showDialog(null)
  } else if (next === 'settings' || next === 'guide') {
    dialogReturn = dialog
    showDialog(next)
  }
}

function updateSelect() {
  const fighter = roster[selection]
  element('select-mode').textContent = mode === 'fight' ? 'FIGHT VS. CPU' : 'PRACTICE'
  element('fighter-description').textContent = fighter.description
  element('fighter-gear').textContent = `${fighter.weapon} · ${fighter.power}`
  for (const card of document.querySelectorAll<HTMLButtonElement>('[data-fighter]')) {
    card.setAttribute('aria-pressed', String(card.dataset.fighter === selection))
  }
}

function updateStory() {
  element('story-progress').textContent = chapterComplete ? 'Chapter complete' : ''
  const button = element('start-story')
  button.firstChild!.textContent = chapterComplete ? 'Replay chapter ' : 'Begin chapter '
}

function disposeFight() {
  loadingRequest++
  audio.suspend()
  renderer?.dispose()
  renderer = null
  match = null
  updateGraphicsStatus(false)
}

function prepareHud() {
  const current = match!
  element('player-name').textContent = roster[current.fighters[0].id].name
  element('enemy-name').textContent = lankaRules && mode === 'practice' ? 'Training target' : roster[current.fighters[1].id].name
  element('enemy-role').textContent = mode === 'practice' ? (lankaRules ? 'PRACTICE' : 'DUMMY') : 'CPU'
  element('practice-tools').hidden = mode !== 'practice'
  element('touch-ui').hidden = false
  element('hud').hidden = false
  element('combo').textContent = ''
  element('announcement').textContent = ''
  const guard = element('dummy-guard')
  guard.setAttribute('aria-pressed', String(current.practiceGuard))
  guard.textContent = current.practiceGuard ? 'Dummy guard on' : 'Dummy guard off'
  updateHud(current)
}

const numbers = new Map<HTMLElement, string>()
function copy(el: HTMLElement, value: string) {
  if (numbers.get(el) === value && el.textContent === value) return
  numbers.set(el, value)
  el.textContent = value
}

function drawSide(side: 'player' | 'enemy', fighter: Fighter, wins: number) {
  for (const kind of ['health', 'energy'] as const) {
    const value = Math.round(kind === 'health' ? fighter.hp : fighter.energy)
    const bar = element(`${side}-${kind}`)
    if (bar.getAttribute('aria-valuenow') !== String(value)) {
      bar.setAttribute('aria-valuenow', String(value))
      bar.style.setProperty('--level', String(value / 100))
    }
  }
  const pips = element(`${side}-wins`)
  pips.setAttribute('aria-label', `${side === 'player' ? 'Player' : 'Opponent'} round wins: ${wins}`)
  Array.from(pips.children).forEach((pip, index) => pip.classList.toggle('won', index < wins))
}

function updateHud(current: Combat) {
  drawSide('player', current.fighters[0], current.wins[0])
  drawSide('enemy', current.fighters[1], current.wins[1])
  element('special').dataset.ready = String(current.fighters[0].energy >= current.ultimateCost(current.fighters[0].id))
  copy(element('round-label'), mode === 'practice' ? 'PRACTICE' : current.clock ? `ROUND ${current.round}` : 'SUDDEN DEATH')
  copy(element('clock'), mode === 'practice' ? '∞' : String(Math.ceil(current.clock / HZ)).padStart(2, '0'))
  let sign = ''
  if (lankaRules && current.phase === 'active') {
    const casting = current.fighters.find(fighter => fighter.move?.kind === 'special' && fighter.move.frame < 30)
    if (casting) sign = casting.id === 'rama' ? 'Brahmastra' : 'Lanka’s Wrath'
    if (current.frame < interruptedUntil) sign = interruptedSign
  }
  if (current.phase === 'ready') sign = current.phaseFrames > 37 ? `Round ${current.round}` : 'Fight'
  if (current.phase === 'round-over') {
    sign = current.roundWinner === null ? 'Double K.O.' : current.clock === 0 ? 'Time' : 'K.O.'
  }
  const announcement = element('announcement')
  announcement.dataset.phase = current.phase
  copy(announcement, sign)
  const player = current.fighters[0]
  copy(element('combo'), player.combo >= 2 ? `${player.combo} hit combo` : '')
  const output = element('fps')
  output.hidden = !settings.fps
  if (settings.fps && renderer) {
    copy(output, `${Math.round(renderer.fps)} FPS · ${renderer.renderSize}`)
    output.dataset.drawCalls = String(renderer.drawCalls)
    output.dataset.renderedFrames = String(renderer.renderedFrameCount)
    output.dataset.rawFps = renderer.fps.toFixed(2)
    output.dataset.renderScale = renderer.resolutionScale.toFixed(2)
    output.dataset.fighters = JSON.stringify(renderer.fighterPresentation)
    output.dataset.playerX = player.x.toFixed(3)
    output.dataset.targetX = current.fighters[1].x.toFixed(3)
  }
}

function results(current: Combat) {
  const won = current.wins[0] > current.wins[1]
  element('result-title').textContent = won ? 'Victory' : 'Defeat'
  element('result-score').textContent = `${current.wins[0]} — ${current.wins[1]} · COURT OF LANKA`
  const detail = element('result-detail')
  detail.textContent = `${roster[current.fighters[won ? 0 : 1].id].name} wins the match.`
  const other = element('result-other')
  other.dataset.nav = mode === 'story' ? 'story' : 'select'
  other.textContent = mode === 'story' ? 'Return to story' : 'Change fighter'
  if (mode === 'story' && won) {
    chapterComplete = true
    detail.textContent = 'Rama wins the duel. Chapter complete.'
    void completeChapter().then(saved => {
      if (!saved && match === current && dialog === 'results') {
        detail.textContent = 'Chapter complete. Progress could not be saved on this device.'
      }
    })
  }
  showDialog('results')
}

function recordDevicePerformance(seconds: number) {
  if (!renderer || !devicePerformance) return
  devicePerformance.sample(seconds, {
    fps: renderer.fps, drawCalls: renderer.drawCalls, renderSize: renderer.renderSize,
    resolutionScale: renderer.resolutionScale, quality: settings.quality,
  })
}

function tick(seconds: number) {
  if (!renderer || !match || dialog) return
  const current = match
  clock.add(seconds)
  let catchUp = 0
  while (catchUp++ < 120 && clock.step()) {
    current.step(controls.read(), cpu.input(current))
    audio.observe(current, settings.sound)
    for (const hit of current.events) {
      renderer.impact(hit)
      audio.hit(hit, settings.sound)
      vibrateHit(hit, settings.haptics)
      if (hit.interruptedUltimate) {
        interruptedSign = `${hit.interruptedUltimate === 'rama' ? 'Brahmastra' : 'Lanka’s Wrath'} interrupted`
        interruptedUntil = current.frame + 45
      }
    }
    if (current.phase === 'finished') {
      updateHud(current)
      renderer.draw(current, seconds)
      recordDevicePerformance(seconds)
      results(current)
      return
    }
    if (lankaRules && current.events.length) {
      // Show the authored contact pose before a slow render frame skips into recovery.
      clock.hold(current.events.some(hit => hit.strike === 'special') ? 4 / HZ : 2 / HZ)
      displayAt = current.frame
      break
    }
    if (lankaRules && current.fighters.some(ultimatePresentationBoundary)) {
      // Preserve pending simulation time while showing the important ultimate poses.
      displayAt = current.frame
      break
    }
  }
  if (current.frame >= displayAt) {
    updateHud(current)
    displayAt = current.frame + 3
  }
  renderer.draw(current, seconds)
  recordDevicePerformance(seconds)
}

function resetFight() {
  const guard = match?.practiceGuard ?? false
  match = new Combat(selection, mode, rules, lankaRules ? settings.roundSeconds : 60)
  interruptedUntil = 0
  match.practiceGuard = guard
  cpu = new Opponent(settings.difficulty)
  clock.reset()
  displayAt = 0
  prepareHud()
}

async function enter(recovering = false) {
  if (comingIn) return
  comingIn = true
  interruptedWhileLoading = false
  updateGraphicsStatus(false)
  start.disabled = true
  const request = ++loadingRequest
  let loading: Renderer | null = null
  audio.unlock(settings.sound)
  setScreen('battle')
  element('hud').hidden = true
  element('touch-ui').hidden = true
  element('practice-tools').hidden = true
  element('pause-button').hidden = true
  element('fps').hidden = true
  element('loading-title').textContent = 'Preparing the arena'
  element('loading-detail').textContent = lankaRules && mode === 'practice'
    ? `Loading ${roster[selection].name} and the arena…` : 'Loading the arena and both fighters…'
  showDialog('loading')
  const next = new Combat(selection, mode, rules, lankaRules ? settings.roundSeconds : 60)
  try {
    const { Renderer: GameRenderer } = await import('./render')
    if (request !== loadingRequest) return
    await waitForCanvasLayout(canvas)
    if (request !== loadingRequest) return
    loading = new GameRenderer(canvas, lankaRules)
    loading.onGraphicsRestored(() => {
      if (request === loadingRequest) updateGraphicsStatus(false)
    })
    await loading.load(next, recovering ? { ...settings, quality: 'auto' } : settings)
    if (request !== loadingRequest) return
    await loading.presentInitialFrame(next)
    if (request !== loadingRequest) return
    renderer = loading
    loading = null
    resetFight()
    element('pause-button').hidden = false
    if (interruptedWhileLoading || document.hidden || graphicsLost || !isLandscape()) {
      if (!graphicsLost) renderer.draw(match!, 0)
      showDialog('pause')
    } else {
      showDialog(null)
      element('pause-button').focus()
    }
  } catch (error) {
    if (request !== loadingRequest) return
    console.error('Arena loading failed', error)
    element('loading-title').textContent = 'Could not load the arena'
    element('loading-detail').textContent = error instanceof Error
      ? `Graphics initialization failed: ${error.message.slice(0, 180)}`
      : 'Graphics initialization failed. Check diagnostics and try again.'
    const report = element('graphics-report')
    report.textContent = loading ? formatGraphicsSnapshot(loading.diagnostics) : JSON.stringify({
      canvas: { css: { width: canvas.getBoundingClientRect().width, height: canvas.getBoundingClientRect().height } },
      viewport: { width: window.innerWidth, height: window.innerHeight, pixelRatio: window.devicePixelRatio },
      error: error instanceof Error ? error.message : String(error),
    }, null, 2)
  } finally {
    loading?.dispose()
    comingIn = false
    start.disabled = false
  }
}

const graphicsDetails = element<HTMLDetailsElement>('graphics-diagnostics')
const graphicsReport = element('graphics-report')
window.setInterval(() => {
  if (!graphicsDetails.open || !renderer) return
  graphicsReport.textContent = formatGraphicsSnapshot(renderer.diagnostics)
}, 500)

function updateGraphicsStatus(lost: boolean) {
  const recovered = graphicsLost && !lost
  graphicsLost = lost
  resumeButton.disabled = lost
  reloadArena.hidden = !lost
  graphicsStatus.hidden = !lost && !(recovered && dialog === 'pause')
  graphicsStatus.textContent = lost ? 'Graphics were interrupted. Wait for recovery or reload the arena.' : 'Graphics recovered. You can resume practice.'
}

canvas.addEventListener('webglcontextlost', event => {
  if (screen !== 'battle') return
  event.preventDefault()
  updateGraphicsStatus(true)
  interrupted()
})
reloadArena.addEventListener('click', () => {
  if (!graphicsLost || comingIn) return
  disposeFight()
  void enter(true)
})

function pause() {
  if (screen !== 'battle' || !match || dialog) return
  showDialog('pause')
}

function resume() {
  if (dialog === 'pause' && !graphicsLost && !document.hidden && isLandscape()) {
    audio.unlock(settings.sound)
    showDialog(null)
    graphicsStatus.hidden = true
    element('pause-button').focus()
  }
}

const landscapeQuery = window.matchMedia('(orientation: landscape)')
function isLandscape() {
  return landscapeQuery.matches
}

function requestLandscapeLock() {
  const orientation = window.screen.orientation as ScreenOrientation & { lock?: (value: 'landscape') => Promise<void> }
  if (orientation?.lock) void orientation.lock('landscape').catch(() => {})
}

function updateOrientation() {
  const landscape = isLandscape()
  rotateScreen.hidden = landscape
  resumeButton.disabled = !landscape || graphicsLost
  if (!landscape && screen === 'battle' && match && !dialog) pause()
}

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
updateOrientation()

function closeSecondary() {
  if (dialog === 'settings' || dialog === 'guide') showDialog(dialogReturn)
}

for (const btn of document.querySelectorAll<HTMLButtonElement>('[data-nav]')) {
  btn.addEventListener('click', () => navigate(btn.dataset.nav!))
}
for (const btn of document.querySelectorAll<HTMLButtonElement>('[data-close]')) btn.addEventListener('click', closeSecondary)
for (const btn of document.querySelectorAll<HTMLButtonElement>('[data-mode]')) {
  btn.addEventListener('click', () => {
    mode = btn.dataset.mode as Mode
    setScreen('select')
    document.querySelector<HTMLButtonElement>(`[data-fighter="${selection}"]`)?.focus()
  })
}
for (const btn of document.querySelectorAll<HTMLButtonElement>('[data-fighter]')) {
  btn.addEventListener('click', () => {
    selection = btn.dataset.fighter as FighterId
    updateSelect()
  })
}
start.addEventListener('click', () => void enter())
element('start-story').addEventListener('click', () => {
  mode = 'story'
  selection = 'rama'
  void enter()
})
function leaveLoading() {
  navigate(mode === 'story' ? 'story' : 'select')
}
element('loading-back').textContent = 'Back'
element('loading-back').addEventListener('click', leaveLoading)
element('pause-button').addEventListener('click', pause)
element('resume').addEventListener('click', resume)
element('rematch').addEventListener('click', () => {
  audio.unlock(settings.sound)
  resetFight()
  showDialog(null)
  element('pause-button').focus()
})
element('reset-practice').addEventListener('click', resetFight)
element('dummy-guard').addEventListener('click', () => {
  if (!match) return
  match.practiceGuard = !match.practiceGuard
  prepareHud()
})
function interrupted() {
  if (comingIn) interruptedWhileLoading = true
  audio.suspend()
  pause()
}
document.addEventListener('visibilitychange', () => { if (document.hidden) interrupted() })
void onNativePause(interrupted).catch(console.warn)
document.addEventListener('keydown', event => {
  if (event.key === 'Escape') {
    if (dialog === 'settings' || dialog === 'guide') closeSecondary()
    else if (dialog === 'pause') resume()
    else if (dialog === 'loading') leaveLoading()
    else if (screen === 'select' || screen === 'story') navigate('home')
    else pause()
  }
  if (event.key === 'Tab' && dialog) {
    const items = [...dialogs[dialog].querySelectorAll<HTMLElement>('button, input, select, [tabindex="0"]')]
    const first = items[0]
    const last = items.at(-1)
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault()
      last?.focus()
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault()
      first?.focus()
    }
  }
})

const quality = element<HTMLSelectElement>('quality')
const difficulty = element<HTMLSelectElement>('difficulty')
difficulty.value = settings.difficulty
difficulty.addEventListener('change', () => {
  settings.difficulty = difficulty.value as 'easy' | 'normal' | 'hard'
  cpu = new Opponent(settings.difficulty)
  saveSettings(settings)
})
const roundDuration = element<HTMLSelectElement>('round-duration')
element('round-setting').hidden = !lankaRules
element('round-setting-detail').hidden = !lankaRules
roundDuration.value = String(settings.roundSeconds)
roundDuration.addEventListener('change', () => {
  settings.roundSeconds = Number(roundDuration.value) as 60 | 90 | 120
  saveSettings(settings)
})
const resolution = element<HTMLInputElement>('resolution')
const sound = element<HTMLInputElement>('sound')
const effectsVolume = element<HTMLInputElement>('effects-volume')
effectsVolume.value = String(Math.round(settings.effectsVolume * 100))
audio.mix(settings.effectsVolume)
effectsVolume.addEventListener('input', () => {
  settings.effectsVolume = Number(effectsVolume.value) / 100
  audio.mix(settings.effectsVolume)
  saveSettings(settings)
})
const fps = element<HTMLInputElement>('show-fps')
quality.value = settings.quality
resolution.value = String(Math.round(settings.resolution * 100))
sound.checked = settings.sound
fps.checked = settings.fps
element('resolution-value').textContent = resolution.value + '%'
quality.addEventListener('change', () => {
  settings.quality = quality.value as QualityPreference
  renderer?.configure(settings)
  saveSettings(settings)
})
resolution.addEventListener('input', () => {
  settings.resolution = Number(resolution.value) / 100
  element('resolution-value').textContent = resolution.value + '%'
})
resolution.addEventListener('change', () => {
  renderer?.configure(settings)
  saveSettings(settings)
})
sound.addEventListener('change', () => {
  settings.sound = sound.checked
  if (!settings.sound) audio.suspend()
  else audio.unlock(true)
  saveSettings(settings)
})
fps.addEventListener('change', () => {
  settings.fps = fps.checked
  saveSettings(settings)
})

const haptics = element<HTMLInputElement>('haptics')
element('haptics-setting').hidden = !hasNativeHaptics
haptics.checked = settings.haptics
haptics.addEventListener('change', () => {
  settings.haptics = haptics.checked
  saveSettings(settings)
})

void readChapter().then(complete => {
  chapterComplete ||= complete
  updateStory()
})

const offline = element<HTMLButtonElement>('story-offline')
const offlineStatus = element('offline-status')
if (native) {
  offlineStatus.hidden = false
  offlineStatus.textContent = 'Available offline.'
} else if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    void startOfflineSupport().then(() => { offline.hidden = false }).catch(console.warn)
  })
}
offline.addEventListener('click', async () => {
  offline.disabled = true
  offlineStatus.hidden = false
  offlineStatus.textContent = 'Saving the game for offline play…'
  try {
    await prepareOffline()
    offlineStatus.textContent = 'Ready for offline play.'
    offline.hidden = true
  } catch {
    offlineStatus.textContent = 'Offline download could not finish. Check your connection and try again.'
  } finally {
    offline.disabled = false
  }
})
