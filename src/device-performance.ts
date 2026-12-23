interface RenderStats {
  fps: number
  drawCalls: number
  renderSize: string
  resolutionScale: number
  quality: string
}

/** Bounded, local-only diagnostics for the explicitly enabled device-testing build. */
export class DevicePerformance {
  private frames: { ms: number; draws: number }[] = []
  private totalFrames = 0
  private activeSeconds = 0
  private lastLog = 0
  private last?: RenderStats

  sample(seconds: number, stats: RenderStats) {
    if (!(seconds > 0) || !Number.isFinite(seconds)) return
    this.frames.push({ ms: seconds * 1000, draws: stats.drawCalls })
    if (this.frames.length > 600) this.frames.shift()
    this.totalFrames++
    this.activeSeconds += seconds
    this.last = stats
    if (this.activeSeconds - this.lastLog >= 10) {
      this.lastLog = this.activeSeconds
      this.save()
    }
  }

  report(label = '') {
    const ordered = this.frames.map(frame => frame.ms).sort((a, b) => a - b)
    const percentile = (fraction: number) => ordered[Math.min(ordered.length - 1, Math.floor(ordered.length * fraction))] ?? null
    const milliseconds = this.frames.reduce((sum, frame) => sum + frame.ms, 0)
    return {
      schema: 1, label, capturedAt: new Date().toISOString(),
      measurement: 'Active render intervals; excludes paused time. Not GPU timing or total device memory.',
      userAgent: navigator.userAgent, pixelRatio: window.devicePixelRatio,
      viewport: [window.innerWidth, window.innerHeight],
      totalFrames: this.totalFrames, activeSeconds: this.activeSeconds,
      averageFps: this.activeSeconds ? this.totalFrames / this.activeSeconds : null,
      windowFrames: this.frames.length, windowSeconds: milliseconds / 1000,
      windowFps: milliseconds ? this.frames.length * 1000 / milliseconds : null,
      frameTimeMs: { median: percentile(.5), p95: percentile(.95), p99: percentile(.99), max: ordered.at(-1) ?? null },
      drawCallsMean: this.frames.length ? this.frames.reduce((sum, frame) => sum + frame.draws, 0) / this.frames.length : null,
      graphics: this.last ?? null,
    }
  }

  reset() {
    this.frames = []
    this.totalFrames = this.activeSeconds = this.lastLog = 0
    this.last = undefined
  }

  save() {
    const report = this.report()
    try { localStorage.setItem('dharmayudha.device-performance', JSON.stringify(report)) } catch { /* Optional diagnostics. */ }
    console.info('[Dharmayudha performance]', report)
  }
}

export function enableDevicePerformance() {
  if (import.meta.env.VITE_DEVICE_PERFORMANCE !== '1') return undefined
  const monitor = new DevicePerformance()
  Object.assign(window, { dharmayudhaPerformance: {
    report: (label?: string) => monitor.report(label), reset: () => monitor.reset(),
  } })
  document.addEventListener('visibilitychange', () => { if (document.hidden) monitor.save() })
  console.info('DHARMAYUDHA_DEVICE_PERFORMANCE_ENABLED', 'FPS overlay enabled. Reports: window.dharmayudhaPerformance.report()')
  return monitor
}
