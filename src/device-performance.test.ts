import { expect, it, vi } from 'vitest'
import { DevicePerformance } from './device-performance'

it('reports measured render timing with bounded history and resets between device trials', () => {
  vi.stubGlobal('navigator', { userAgent: 'device-test' })
  vi.stubGlobal('window', { devicePixelRatio: 3, innerWidth: 874, innerHeight: 402 })
  vi.stubGlobal('localStorage', { setItem: vi.fn() })
  const log = vi.spyOn(console, 'info').mockImplementation(() => {})
  try {
    const monitor = new DevicePerformance()
    const stats = { fps: 60, drawCalls: 44, renderSize: '874 × 402', resolutionScale: 1, quality: 'ultra' }
    for (let frame = 0; frame < 720; frame++) monitor.sample(1 / 60, stats)
    const report = monitor.report('iPhone 17 trial')
    expect(report.totalFrames).toBe(720)
    expect(report.windowFrames).toBe(600)
    expect(report.averageFps).toBeCloseTo(60)
    expect(report.frameTimeMs.p95).toBeCloseTo(1000 / 60)
    expect(report.drawCallsMean).toBe(44)
    expect(localStorage.setItem).toHaveBeenCalled()
    monitor.reset()
    expect(monitor.report().totalFrames).toBe(0)
    expect(monitor.report().frameTimeMs.p95).toBeNull()
  } finally { log.mockRestore(); vi.unstubAllGlobals() }
})
