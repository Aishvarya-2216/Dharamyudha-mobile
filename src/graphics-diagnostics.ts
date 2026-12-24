import type { Engine } from '@babylonjs/core/Engines/engine'

export interface CanvasDimensions {
  width: number
  height: number
}

export interface InitialFrameStatus {
  canvas: CanvasDimensions
  engine: CanvasDimensions
  drawingBuffer: CanvasDimensions
  renderedFrames: number
  drawCalls: number
  fightersVisible: boolean
}

export function hasCanvasDimensions({ width, height }: CanvasDimensions) {
  return Number.isFinite(width) && Number.isFinite(height) && width > 0 && height > 0
}

export function hasRenderedInitialFrame(status: InitialFrameStatus) {
  return hasCanvasDimensions(status.canvas) &&
    hasCanvasDimensions(status.engine) &&
    hasCanvasDimensions(status.drawingBuffer) &&
    status.renderedFrames > 0 &&
    status.drawCalls > 0 &&
    status.fightersVisible
}

export async function waitForCanvasLayout(canvas: HTMLCanvasElement, timeoutMs = 8000) {
  const dimensions = () => {
    const rect = canvas.getBoundingClientRect()
    return { width: rect.width, height: rect.height }
  }
  const ready = () => !document.hidden && hasCanvasDimensions(dimensions())
  if (ready()) return

  await new Promise<void>((resolve, reject) => {
    let frame = 0
    const observer = new ResizeObserver(check)
    const timeout = window.setTimeout(() => finish(new Error('The graphics canvas did not receive a visible layout size.')), timeoutMs)
    function finish(error?: Error) {
      cancelAnimationFrame(frame)
      clearTimeout(timeout)
      observer.disconnect()
      window.removeEventListener('resize', check)
      window.removeEventListener('orientationchange', check)
      window.visualViewport?.removeEventListener('resize', check)
      document.removeEventListener('visibilitychange', check)
      if (error) reject(error)
      else resolve()
    }
    function check() {
      if (ready()) {
        finish()
        return
      }
      frame = requestAnimationFrame(check)
    }
    observer.observe(canvas)
    window.addEventListener('resize', check)
    window.addEventListener('orientationchange', check)
    window.visualViewport?.addEventListener('resize', check)
    document.addEventListener('visibilitychange', check)
    check()
  })
}

export function graphicsSnapshot(
  engine: Engine,
  canvas: HTMLCanvasElement,
  renderedFrames: number,
  drawCalls: number,
  contextErrors: string[],
  assetErrors: string[],
) {
  const rect = canvas.getBoundingClientRect()
  const gl = canvas.getContext('webgl2') ?? canvas.getContext('webgl')
  const caps = engine.getCaps()
  const debugInfo = gl?.getExtension('WEBGL_debug_renderer_info') as {
    UNMASKED_VENDOR_WEBGL: number
    UNMASKED_RENDERER_WEBGL: number
  } | null
  const vendor = gl
    ? gl.getParameter(debugInfo?.UNMASKED_VENDOR_WEBGL ?? gl.VENDOR)
    : 'unavailable'
  const renderer = gl
    ? gl.getParameter(debugInfo?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER)
    : 'unavailable'
  return {
    canvas: {
      css: { width: rect.width, height: rect.height },
      element: { width: canvas.width, height: canvas.height },
      engine: { width: engine.getRenderWidth(), height: engine.getRenderHeight() },
      drawingBuffer: { width: gl?.drawingBufferWidth ?? 0, height: gl?.drawingBufferHeight ?? 0 },
    },
    viewport: { width: window.innerWidth, height: window.innerHeight, pixelRatio: window.devicePixelRatio },
    webgl: {
      version: engine.webGLVersion,
      contextLost: gl?.isContextLost() ?? true,
      vendor,
      renderer,
      maxTextureSize: caps.maxTextureSize,
      maxRenderbufferSize: gl?.getParameter(gl.MAX_RENDERBUFFER_SIZE) ?? 0,
      compressedTextures: {
        astc: Boolean(caps.astc),
        bptc: Boolean(caps.bptc),
        etc2: Boolean(caps.etc2),
        s3tc: Boolean(caps.s3tc),
      },
    },
    renderedFrames,
    drawCalls,
    contextErrors: [...contextErrors],
    assetErrors: [...assetErrors],
  }
}

export function formatGraphicsSnapshot(snapshot: ReturnType<typeof graphicsSnapshot>) {
  return JSON.stringify(snapshot, null, 2)
}
