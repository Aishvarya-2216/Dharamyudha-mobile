import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { Combat, STAGE_EDGE } from './combat'
import { Opponent, type Difficulty } from './opponent'

it('completes 1,008 deterministic CPU matches across both fighters and every difficulty pairing', () => {
  const rows = []
  const levels: Difficulty[] = ['easy', 'normal', 'hard']
  const metrics = Object.fromEntries(levels.map(level => [level, {
    matches: 0, matchWins: 0, wins: 0, losses: 0, frames: 0, forwardFrames: 0, backwardFrames: 0,
    cornerPressureFrames: 0, cornerExposureFrames: 0, rolls: 0, jumps: 0,
    attackKinds: new Set<string>(), attackCounts: {} as Record<string, number>,
  }])) as Record<Difficulty, {
    matches: number; matchWins: number; wins: number; losses: number; frames: number
    forwardFrames: number; backwardFrames: number; cornerPressureFrames: number; cornerExposureFrames: number
    rolls: number; jumps: number; attackKinds: Set<string>; attackCounts: Record<string, number>
  }>
  const characterMetrics = {
    rama: { matches: 0, matchWins: 0, wins: 0, losses: 0, frames: 0, forwardFrames: 0, backwardFrames: 0,
      cornerPressureFrames: 0, cornerExposureFrames: 0, rolls: 0, jumps: 0, attackKinds: new Set<string>(), attackCounts: {} as Record<string, number> },
    ravana: { matches: 0, matchWins: 0, wins: 0, losses: 0, frames: 0, forwardFrames: 0, backwardFrames: 0,
      cornerPressureFrames: 0, cornerExposureFrames: 0, rolls: 0, jumps: 0, attackKinds: new Set<string>(), attackCounts: {} as Record<string, number> },
  }
  let seed = 1
  let maxCombo = 0
  let maxFrames = 0
  for (const id of ['rama', 'ravana'] as const) for (const first of levels) for (const second of levels) {
    const row = { id, playerDifficulty: first, cpuDifficulty: second, matches: 0, playerWins: 0,
      cpuWins: 0, draws: 0, totalFrames: 0, forwardFrames: 0, backwardFrames: 0,
      cornerPressureFrames: 0, cornerExposureFrames: 0, rolls: 0, jumps: 0, attackKinds: new Set<string>() }
    for (let repeat = 0; repeat < 56; repeat++) {
      const match = new Combat(id, 'fight', 'lanka')
      const player = new Opponent(first, seed++)
      const cpu = new Opponent(second, seed++)
      while (match.phase !== 'finished' && match.frame < 36000) {
        const before = match.fighters.map(fighter => ({ x: fighter.x, dir: fighter.dir, y: fighter.y, rolling: Boolean(fighter.roll) }))
        match.step(player.input(match, 0), cpu.input(match, 1))
        for (const side of [0, 1] as const) {
          const fighter = match.fighters[side]
          const opponent = match.fighters[side === 0 ? 1 : 0]
          const stats = metrics[side === 0 ? first : second]
          const characterStats = characterMetrics[fighter.id]
          const delta = fighter.x - before[side].x
          stats.frames++
          characterStats.frames++
          if (delta * before[side].dir > .001) {
            stats.forwardFrames++; characterStats.forwardFrames++; row.forwardFrames++
          }
          if (delta * before[side].dir < -.001) {
            stats.backwardFrames++; characterStats.backwardFrames++; row.backwardFrames++
          }
          if (Math.abs(fighter.x) > STAGE_EDGE - .8) {
            stats.cornerExposureFrames++; characterStats.cornerExposureFrames++; row.cornerExposureFrames++
          }
          if (Math.abs(opponent.x) > STAGE_EDGE - .8 && Math.abs(opponent.x - fighter.x) <= 2.35) {
            stats.cornerPressureFrames++
            characterStats.cornerPressureFrames++
            row.cornerPressureFrames++
          }
          if (fighter.roll && !before[side].rolling) {
            stats.rolls++; characterStats.rolls++; row.rolls++
          }
          if (!before[side].y && fighter.y > 0) {
            stats.jumps++; characterStats.jumps++; row.jumps++
          }
          if (fighter.move?.frame === 0) {
            const kind = `${fighter.id}:${fighter.move.kind}${fighter.move.style ? `:${fighter.move.style}` : ''}`
            stats.attackKinds.add(kind)
            characterStats.attackKinds.add(kind)
            stats.attackCounts[kind] = (stats.attackCounts[kind] ?? 0) + 1
            characterStats.attackCounts[kind] = (characterStats.attackCounts[kind] ?? 0) + 1
            row.attackKinds.add(kind)
          }
          if (match.frame % 60 === 0) {
            if (!Number.isFinite(fighter.hp + fighter.x + fighter.y + fighter.energy)) throw new Error('Non-finite combat state')
            if (fighter.hp < 0 || fighter.hp > 100 || fighter.energy < 0 || fighter.energy > 100 || Math.abs(fighter.x) > STAGE_EDGE + .001) throw new Error('Combat invariant violated')
            maxCombo = Math.max(maxCombo, fighter.combo)
          }
        }
      }
      expect(match.phase, JSON.stringify({ id, first, second, repeat })).toBe('finished')
      expect(Math.max(...match.wins)).toBeGreaterThanOrEqual(2)
      row.matches++
      row.playerWins += Number(match.wins[0] > match.wins[1])
      row.cpuWins += Number(match.wins[1] > match.wins[0])
      row.draws += Number(match.wins[0] === match.wins[1])
      row.totalFrames += match.frame
      for (const side of [0, 1] as const) {
        const stats = metrics[side === 0 ? first : second]
        const characterStats = characterMetrics[match.fighters[side].id]
        stats.matches++
        stats.matchWins += Number(match.wins[side] > match.wins[side === 1 ? 0 : 1])
        stats.wins += match.wins[side]
        stats.losses += match.wins[side === 1 ? 0 : 1]
        characterStats.matches++
        characterStats.matchWins += Number(match.wins[side] > match.wins[side === 1 ? 0 : 1])
        characterStats.wins += match.wins[side]
        characterStats.losses += match.wins[side === 1 ? 0 : 1]
      }
      maxFrames = Math.max(maxFrames, match.frame)
    }
    rows.push(row)
  }
  const difficultyMetrics = Object.fromEntries(levels.map(level => {
    const stats = metrics[level]
    return [level, { ...stats, attackKinds: [...stats.attackKinds], attackCounts: stats.attackCounts,
      matchWinRate: stats.matchWins / stats.matches, roundWinRate: stats.wins / (stats.wins + stats.losses),
      backwardForwardRatio: stats.backwardFrames / Math.max(1, stats.forwardFrames) }]
  }))
  const characterReport = Object.fromEntries((['rama', 'ravana'] as const).map(id => {
    const stats = characterMetrics[id]
    return [id, { ...stats, attackKinds: [...stats.attackKinds],
      matchWinRate: stats.matchWins / stats.matches, roundWinRate: stats.wins / (stats.wins + stats.losses),
      backwardForwardRatio: stats.backwardFrames / Math.max(1, stats.forwardFrames) }]
  }))
  const report = { completed: rows.reduce((sum, row) => sum + row.matches, 0), maxFrames, maxCombo,
    rows: rows.map(row => ({ ...row, attackKinds: [...row.attackKinds] })),
    difficultyMetrics, characterMetrics: characterReport, passed: true }
  expect(report.completed).toBe(1008)
  expect(metrics.easy.forwardFrames + metrics.normal.forwardFrames + metrics.hard.forwardFrames).toBeGreaterThan(0)
  expect(metrics.easy.backwardFrames + metrics.normal.backwardFrames + metrics.hard.backwardFrames).toBeGreaterThan(0)
  expect(metrics.easy.cornerPressureFrames + metrics.normal.cornerPressureFrames + metrics.hard.cornerPressureFrames).toBeGreaterThan(0)
  expect(metrics.easy.rolls + metrics.normal.rolls + metrics.hard.rolls).toBeGreaterThan(0)
  expect(metrics.easy.jumps + metrics.normal.jumps + metrics.hard.jumps).toBeGreaterThan(0)
  for (const level of levels) expect(metrics[level].attackKinds.size).toBeGreaterThanOrEqual(3)
  expect(metrics.normal.matchWins / metrics.normal.matches).toBeGreaterThan(metrics.easy.matchWins / metrics.easy.matches)
  expect(metrics.hard.matchWins / metrics.hard.matches).toBeGreaterThan(metrics.normal.matchWins / metrics.normal.matches)
  for (const level of levels) {
    expect(metrics[level].backwardFrames / metrics[level].forwardFrames).toBeLessThan(2.2)
    expect(metrics[level].cornerPressureFrames / metrics[level].frames).toBeLessThan(.05)
  }
  expect(characterMetrics.ravana.attackCounts['ravana:heavy'] ?? 0).toBeGreaterThan(characterMetrics.rama.attackCounts['rama:heavy'] ?? 0)
  if (process.env.BETA_REPORT_DIRECTORY) {
    mkdirSync(process.env.BETA_REPORT_DIRECTORY, { recursive: true })
    writeFileSync(join(process.env.BETA_REPORT_DIRECTORY, 'simulation-endurance.json'), JSON.stringify(report, null, 2))
  }
}, 120000)
