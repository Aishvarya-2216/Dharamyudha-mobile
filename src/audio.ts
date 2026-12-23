import { attackData, type Combat, type Hit } from './combat'

const cues = ['impact-1', 'impact-2', 'impact-3', 'block', 'round', 'victory', 'swing-1', 'swing-2', 'sword', 'cloth'] as const
type Cue = typeof cues[number]

/** Decoded sample buffers are reused; sources are short-lived and polyphony is bounded. */
export class FightAudio {
  private context?: AudioContext
  private bus?: GainNode
  private buffers = new Map<Cue, AudioBuffer>()
  private sources = new Set<AudioBufferSourceNode>()
  private loading?: Promise<void>
  private volume = .75
  private variation = 0
  private lastMatch?: Combat
  private lastPhase = ''
  private lastSteps = [-1, -1]
  private lastFrame = -1

  mix(effects: number) {
    this.volume = Math.max(0, Math.min(1, effects))
    if (this.bus && this.context) this.bus.gain.setTargetAtTime(this.volume, this.context.currentTime, .025)
  }

  unlock(enabled: boolean) {
    if (!enabled || !window.AudioContext) return
    try {
      if (!this.context) {
        this.context = new AudioContext()
        this.bus = this.context.createGain()
        this.bus.gain.value = this.volume
        const limiter = this.context.createDynamicsCompressor()
        limiter.threshold.value = -8
        limiter.ratio.value = 8
        this.bus.connect(limiter)
        limiter.connect(this.context.destination)
      }
      void this.context.resume().catch(() => {})
      this.loading ??= Promise.all(cues.map(async cue => {
        try {
          const response = await fetch(new URL(`audio/combat/${cue}.mp3`, new URL(import.meta.env.BASE_URL, document.baseURI)))
          if (response.ok) this.buffers.set(cue, await this.context!.decodeAudioData(await response.arrayBuffer()))
        } catch { /* A missing optional cue must never stop combat. */ }
      })).then(() => {})
    } catch { /* Audio is optional for play. */ }
  }

  suspend() {
    for (const source of this.sources) source.stop()
    this.sources.clear()
    if (this.context && this.context.state !== 'closed') void this.context.suspend().catch(() => {})
  }

  private play(cue: Cue, volume = 1, pan = 0, rate = 1) {
    const ctx = this.context, buffer = this.buffers.get(cue)
    if (!ctx || !buffer || ctx.state !== 'running' || !this.bus || this.sources.size >= 12) return
    const source = ctx.createBufferSource()
    source.buffer = buffer
    source.playbackRate.value = rate
    const gain = ctx.createGain()
    gain.gain.value = volume
    const spatial = ctx.createStereoPanner()
    spatial.pan.value = Math.max(-.65, Math.min(.65, pan))
    source.connect(gain).connect(spatial).connect(this.bus)
    this.sources.add(source)
    source.onended = () => { this.sources.delete(source); source.disconnect(); gain.disconnect(); spatial.disconnect() }
    source.start()
  }

  observe(match: Combat, enabled: boolean) {
    if (!enabled) return
    if (this.lastMatch !== match || match.frame < this.lastFrame) {
      this.lastMatch = match
      this.lastPhase = ''
      this.lastSteps = [-1, -1]
    }
    if (match.phase !== this.lastPhase) {
      if (match.phase === 'ready') this.play('round', .35)
      if (match.phase === 'round-over' || match.phase === 'finished') this.play('victory', .4)
      this.lastPhase = match.phase
    }
    for (const [side, fighter] of match.fighters.entries()) {
      const move = fighter.move
      const pan = fighter.x / 6
      if (move) {
        const attack = attackData(fighter.id, move.kind, match.rules, move.style)
        if (move.frame === 1 && move.kind === 'special') this.play(fighter.id === 'ravana' ? 'sword' : 'cloth', .7, pan)
        if (move.frame === Math.max(1, attack.startup - 4)) {
          this.play(move.kind === 'kick' ? 'swing-2' : 'swing-1', move.kind === 'special' ? .9 : .45, pan)
        }
      } else if (Math.abs(fighter.motion) > .2 && !fighter.y && !fighter.knockdown && !fighter.stagger) {
        const stride = Math.floor(match.frame / 19)
        if (stride !== this.lastSteps[side]) { this.play('cloth', .13, pan); this.lastSteps[side] = stride }
      }
    }
    this.lastFrame = match.frame
  }

  hit(event: Hit, enabled: boolean) {
    if (!enabled) return
    const cue = event.type === 'block' ? 'block' : cues[this.variation++ % 3]
    this.play(cue, event.strike === 'special' ? 1 : .75, event.x / 6, event.strike === 'kick' ? .88 : 1)
    if (event.strike === 'special') this.play('sword', .35, event.x / 6, .8)
  }
}
