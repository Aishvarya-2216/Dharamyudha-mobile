import type { Hit } from './combat'

export class FightAudio {
  private context?: AudioContext

  unlock(enabled: boolean) {
    if (!enabled || !window.AudioContext) return
    try {
      this.context ??= new AudioContext()
      void this.context.resume().catch(() => {})
    } catch {
      // Audio is optional for play.
    }
  }

  suspend() {
    if (this.context && this.context.state !== 'closed') void this.context.suspend().catch(() => {})
  }

  hit(event: Hit, enabled: boolean) {
    if (!enabled || this.context?.state !== 'running') return
    const ctx = this.context
    const now = ctx.currentTime
    const oscillator = ctx.createOscillator()
    const gain = ctx.createGain()
    const tone = event.type === 'block' ? 465 : event.strike === 'special' ? 200 : 125
    oscillator.type = event.type === 'block' ? 'triangle' : 'sine'
    oscillator.frequency.setValueAtTime(tone, now)
    oscillator.frequency.exponentialRampToValueAtTime(tone * .32, now + .17)
    gain.gain.setValueAtTime(.001, now)
    gain.gain.exponentialRampToValueAtTime(.105, now + .012)
    gain.gain.exponentialRampToValueAtTime(.001, now + .21)
    oscillator.connect(gain)
    gain.connect(ctx.destination)
    oscillator.start(now)
    oscillator.stop(now + .22)
  }
}
