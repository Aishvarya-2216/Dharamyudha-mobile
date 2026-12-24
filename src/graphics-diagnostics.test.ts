import { describe, expect, it } from 'vitest'
import { hasCanvasDimensions, hasRenderedInitialFrame } from './graphics-diagnostics'

describe('graphics readiness', () => {
  it('rejects zero-sized, invalid, or incomplete canvas dimensions', () => {
    expect(hasCanvasDimensions({ width: 0, height: 720 })).toBe(false)
    expect(hasCanvasDimensions({ width: 320, height: Number.NaN })).toBe(false)
    expect(hasCanvasDimensions({ width: 320, height: 180 })).toBe(true)
  })

  it('requires a visible canvas, drawing buffer, rendered frame, draw calls, and fighters before combat', () => {
    const ready = {
      canvas: { width: 874, height: 402 },
      engine: { width: 1118, height: 515 },
      drawingBuffer: { width: 1118, height: 515 },
      renderedFrames: 1,
      drawCalls: 20,
      fightersVisible: true,
    }
    expect(hasRenderedInitialFrame(ready)).toBe(true)
    expect(hasRenderedInitialFrame({ ...ready, engine: { width: 0, height: 0 } })).toBe(false)
    expect(hasRenderedInitialFrame({ ...ready, drawingBuffer: { width: 0, height: 0 } })).toBe(false)
    expect(hasRenderedInitialFrame({ ...ready, renderedFrames: 0 })).toBe(false)
    expect(hasRenderedInitialFrame({ ...ready, drawCalls: 0 })).toBe(false)
    expect(hasRenderedInitialFrame({ ...ready, fightersVisible: false })).toBe(false)
  })
})
