import { native } from './platform'

export async function startOfflineSupport() {
  if (!import.meta.env.PROD || native || !('serviceWorker' in navigator)) return
  const base = new URL(import.meta.env.BASE_URL, document.baseURI)
  await navigator.serviceWorker.register(new URL('sw.js', base), { scope: base.pathname })
}

export async function prepareOffline(): Promise<void> {
  const registration = await navigator.serviceWorker.getRegistration()
  if (!registration) throw new Error('Offline installation is unavailable.')
  const worker = navigator.serviceWorker.controller ?? registration.active
  if (!worker) throw new Error('Offline installation has not finished yet.')
  await new Promise<void>((resolve, reject) => {
    const channel = new MessageChannel()
    const timeout = window.setTimeout(() => finish(new Error('Offline download timed out.')), 120_000)
    const finish = (error?: Error) => {
      window.clearTimeout(timeout)
      channel.port1.close()
      if (error) reject(error)
      else resolve()
    }
    channel.port1.onmessage = ({ data }: MessageEvent<{ ready: boolean }>) => {
      finish(data?.ready ? undefined : new Error('Offline download failed.'))
    }
    worker.postMessage({ type: 'prepare-offline' }, [channel.port2])
  })
}
