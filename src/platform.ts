import { Capacitor } from '@capacitor/core'
import { App } from '@capacitor/app'
import { Haptics, ImpactStyle } from '@capacitor/haptics'
import { Preferences } from '@capacitor/preferences'
import type { Hit } from './combat'

export const native = Capacitor.isNativePlatform()
export const hasNativeHaptics = native && Capacitor.isPluginAvailable('Haptics')

export async function onNativePause(pause: () => void) {
  if (!native) return
  window.addEventListener('nativeaudiointerruption', pause)
  if (Capacitor.isPluginAvailable('App')) {
    await Promise.all([
      App.addListener('pause', pause),
      App.addListener('appStateChange', ({ isActive }) => { if (!isActive) pause() }),
    ])
  }
}

export function vibrateHit(hit: Hit, enabled: boolean) {
  if (!hasNativeHaptics || !enabled) return
  const style = hit.type === 'block' ? ImpactStyle.Light : hit.damage > 18 ? ImpactStyle.Heavy : ImpactStyle.Medium
  void Haptics.impact({ style }).catch(() => {})
}

const CHAPTER_KEY = 'dharmayudha.story.lanka.v1'

export async function readChapter(): Promise<boolean> {
  try {
    return (await Preferences.get({ key: CHAPTER_KEY })).value === 'complete'
  } catch {
    return false
  }
}

export async function completeChapter(): Promise<boolean> {
  try {
    await Preferences.set({ key: CHAPTER_KEY, value: 'complete' })
    return true
  } catch {
    return false
  }
}
