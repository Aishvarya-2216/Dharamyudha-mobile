export type Quality = 'low' | 'medium' | 'high' | 'ultra'
export type QualityPreference = Quality | 'auto'
export interface Settings {
  quality: QualityPreference
  resolution: number
  sound: boolean
  fps: boolean
  haptics: boolean
  roundSeconds: 60 | 90 | 120
  difficulty: 'easy' | 'normal' | 'hard'
  musicVolume: number
  effectsVolume: number
}
const defaults: Settings = { quality: 'medium', resolution: .8, sound: true, fps: false, haptics: true, roundSeconds: 90,
  difficulty: 'normal', musicVolume: .30, effectsVolume: .75 }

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
      roundSeconds: saved.roundSeconds === 60 || saved.roundSeconds === 120 ? saved.roundSeconds : 90,
      difficulty: saved.difficulty === 'easy' || saved.difficulty === 'hard' ? saved.difficulty : 'normal',
      musicVolume: typeof saved.musicVolume === 'number' && Number.isFinite(saved.musicVolume) ? Math.max(0, Math.min(1, saved.musicVolume)) : defaults.musicVolume,
      effectsVolume: typeof saved.effectsVolume === 'number' && Number.isFinite(saved.effectsVolume) ? Math.max(0, Math.min(1, saved.effectsVolume)) : defaults.effectsVolume,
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
