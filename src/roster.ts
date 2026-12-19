export type Button = 'punch' | 'kick' | 'weapon' | 'special' | 'dodge'
export type Strike = 'punch' | 'kick' | 'heavy' | 'weapon' | 'special'
export type FighterId = 'rama' | 'ravana'

export interface Attack {
  startup: number
  active: number
  recovery: number
  reach: number
  height: 'high' | 'mid' | 'low'
  damage: number
  push: number
  stun: number
  cost?: number
  knockdown?: boolean
  chain?: readonly Strike[]
}

export interface Character {
  name: string
  title: string
  weapon: string
  power: string
  description: string
  asset: string
  rig: string
  color: string
  speed: number
  weight: number
  attacks: Record<Strike, Attack>
}

export const roster: Record<FighterId, Character> = {
  rama: {
    name: 'Rama', title: 'Prince of Ayodhya', weapon: 'Kodanda bow', power: 'Solar Arrow',
    description: 'Quick steps and precise strikes. Use Kodanda to keep your opponent at range.',
    asset: 'prototype-assets/models/rama.glb', rig: 'phase-one', color: '#83b7ac', speed: 3.5, weight: 1,
    attacks: {
      punch:  { startup: 6,  active: 4, recovery: 13, reach: 1.18, height: 'high', damage: 6,  push: .40, stun: 20, chain: ['kick', 'heavy', 'weapon', 'special'] },
      kick:   { startup: 10, active: 5, recovery: 17, reach: 1.48, height: 'mid',  damage: 10, push: .72, stun: 24, chain: ['weapon', 'special'] },
      heavy:  { startup: 15, active: 5, recovery: 23, reach: 1.65, height: 'low',  damage: 16, push: 1.3, stun: 31, knockdown: true },
      weapon: { startup: 13, active: 5, recovery: 24, reach: 3.25, height: 'high', damage: 13, push: 1.1, stun: 23, chain: ['special'] },
      special:{ startup: 20, active: 7, recovery: 32, reach: 5.7,  height: 'mid',  damage: 23, push: 1.9, stun: 42, cost: 45, knockdown: true },
    },
  },
  ravana: {
    name: 'Ravana', title: 'King of Lanka', weapon: 'Chandrahara sword', power: 'Lanka’s Wrath',
    description: 'Command the ground with a sweeping blade and punishing close-range blows.',
    asset: 'prototype-assets/models/ravana.glb', rig: 'phase-one', color: '#d88c69', speed: 2.78, weight: 1.26,
    attacks: {
      punch:  { startup: 8,  active: 4, recovery: 14, reach: 1.26, height: 'high', damage: 8,  push: .48, stun: 23, chain: ['kick', 'heavy', 'weapon', 'special'] },
      kick:   { startup: 12, active: 5, recovery: 20, reach: 1.55, height: 'mid',  damage: 12, push: .85, stun: 26, chain: ['weapon', 'special'] },
      heavy:  { startup: 19, active: 6, recovery: 27, reach: 1.77, height: 'low',  damage: 22, push: 1.6, stun: 36, knockdown: true },
      weapon: { startup: 15, active: 6, recovery: 24, reach: 2.23, height: 'mid',  damage: 17, push: 1.4, stun: 28, chain: ['special'] },
      special:{ startup: 23, active: 9, recovery: 35, reach: 2.95, height: 'mid',  damage: 31, push: 2.2, stun: 47, cost: 45, knockdown: true },
    },
  },
}
