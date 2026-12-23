import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { Combat, STAGE_EDGE } from './combat'
import { Opponent, type Difficulty } from './opponent'

it('completes 1,008 deterministic CPU matches across both fighters and every difficulty pairing', () => {
  const rows = []
  const levels: Difficulty[] = ['easy', 'normal', 'hard']
  let seed = 1
  let maxCombo = 0
  let maxFrames = 0
  for (const id of ['rama', 'ravana'] as const) for (const first of levels) for (const second of levels) {
    const row = { id, playerDifficulty: first, cpuDifficulty: second, matches: 0, playerWins: 0, totalFrames: 0 }
    for (let repeat = 0; repeat < 56; repeat++) {
      const match = new Combat(id, 'fight', 'lanka')
      const player = new Opponent(first, seed++)
      const cpu = new Opponent(second, seed++)
      while (match.phase !== 'finished' && match.frame < 36000) {
        match.step(player.input(match, 0), cpu.input(match, 1))
        if (match.frame % 60 === 0) for (const fighter of match.fighters) {
          if (!Number.isFinite(fighter.hp + fighter.x + fighter.y + fighter.energy)) throw new Error('Non-finite combat state')
          if (fighter.hp < 0 || fighter.hp > 100 || fighter.energy < 0 || fighter.energy > 100 || Math.abs(fighter.x) > STAGE_EDGE + .001) throw new Error('Combat invariant violated')
          maxCombo = Math.max(maxCombo, fighter.combo)
        }
      }
      expect(match.phase, JSON.stringify({ id, first, second, repeat })).toBe('finished')
      expect(Math.max(...match.wins)).toBeGreaterThanOrEqual(2)
      row.matches++
      row.playerWins += Number(match.wins[0] > match.wins[1])
      row.totalFrames += match.frame
      maxFrames = Math.max(maxFrames, match.frame)
    }
    rows.push(row)
  }
  const report = { completed: rows.reduce((sum, row) => sum + row.matches, 0), maxFrames, maxCombo, rows, passed: true }
  expect(report.completed).toBe(1008)
  if (process.env.BETA_REPORT_DIRECTORY) {
    mkdirSync(process.env.BETA_REPORT_DIRECTORY, { recursive: true })
    writeFileSync(join(process.env.BETA_REPORT_DIRECTORY, 'simulation-endurance.json'), JSON.stringify(report, null, 2))
  }
}, 120000)
