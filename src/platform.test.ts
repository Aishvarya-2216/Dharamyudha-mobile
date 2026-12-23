import { beforeEach, describe, expect, it, vi } from 'vitest'
import { completeChapter, readChapter } from './platform'
import { Preferences } from '@capacitor/preferences'

vi.mock('@capacitor/preferences', () => {
  const stored = new Map<string, string>()
  return { Preferences: {
    get: vi.fn(async ({ key }: { key: string }) => ({ value: stored.get(key) ?? null })),
    set: vi.fn(async ({ key, value }: { key: string; value: string }) => { stored.set(key, value) }),
    clear: async () => { stored.clear() },
  } }
})

describe('chapter progress', () => {
  beforeEach(async () => { await Preferences.clear() })

  it('treats a missing completion as a new chapter and reads back saved progress', async () => {
    await expect(readChapter()).resolves.toBe(false)
    await expect(completeChapter()).resolves.toBe(true)
    await expect(readChapter()).resolves.toBe(true)
  })

  it('handles storage read and write failures', async () => {
    vi.mocked(Preferences.get).mockRejectedValueOnce(new Error('Storage unavailable'))
    vi.mocked(Preferences.set).mockRejectedValueOnce(new Error('Storage unavailable'))
    await expect(readChapter()).resolves.toBe(false)
    await expect(completeChapter()).resolves.toBe(false)
  })
})
