export type Quality = 'low' | 'medium' | 'high' | 'ultra'
export type QualityPreference = Quality | 'auto'
export interface Settings {
  quality: QualityPreference
  resolution: number
  sound: boolean
  fps: boolean
  haptics: boolean
}
const defaults: Settings = { quality: 'medium', resolution: .8, sound: true, fps: false, haptics: true }

export function readSettings(defaultQuality: QualityPreference = defaults.quality): Settings {
  try {
    const saved = JSON.parse(localStorage.getItem('dharmayudha.settings') ?? '{}') as Partial<Settings> | null
    if (!saved) return { ...defaults, quality: defaultQuality }
    return {
      quality: saved.quality === 'low' || saved.quality === 'medium' || saved.quality === 'high' || saved.quality === 'ultra' || saved.quality === 'auto' ? saved.quality : defaultQuality,
      resolution: typeof saved.resolution === 'number' ? Math.max(.55, Math.min(1, saved.resolution)) : defaults.resolution,
      sound: typeof saved.sound === 'boolean' ? saved.sound : defaults.sound,
      fps: typeof saved.fps === 'boolean' ? saved.fps : defaults.fps,
      haptics: typeof saved.haptics === 'boolean' ? saved.haptics : defaults.haptics,
    }
  } catch {
    return { ...defaults, quality: defaultQuality }
  }
}

export function saveSettings(settings: Settings) {
  try {
    localStorage.setItem('dharmayudha.settings', JSON.stringify(settings))
  } catch {
    // Settings remain available for this session.
  }
}
