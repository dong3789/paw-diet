export type Species = 'dog' | 'cat'
export type ChainId = 'food' | 'veg' | 'move' | 'water'
export type TagId = 'renal' | 'joint' | 'endocrine' | 'heart' | 'senior'
export type TileType =
  | 'flower'
  | 'path'
  | 'tree'
  | 'bench'
  | 'lamp'
  | 'homeUpgrade'
  | 'fountain'
  | 'pond'
  | 'landmark'
export type GateKind = 'achieve' | 'maintain' | 'increase' | 'rapid'

export interface Pet {
  species: Species
  name: string
  startWeight: number
  targetWeight: number
  mealsPerDay: number
  foodKcalPerKg: number | null
  tags: TagId[]
  family: string[]
}

export interface WeightEntry {
  id: string
  day: string
  kg: number
}

export interface GateRecord {
  id: string
  day: string
  kind: GateKind
  weight: number
  fromWeight: number
  stageIndex: number
  bowls: number
  zoneOpened: boolean
}

export interface Stage {
  index: number
  startWeight: number
  targetWeight: number
}

export interface Tile {
  id: string
  type: TileType
  x: number
  y: number
}

export interface MergeItem {
  id: string
  chain: ChainId
  level: number
  gold?: boolean
}

export interface Order {
  id: string
  resident: string
  emoji: string
  line: string
  chain: ChainId
  level: number
  count: number
  bowls: number
  practice: boolean
  createdDay: string
}

export interface TodayState {
  day: string
  quests: Record<string, boolean>
  snackKcal: number
  feeding: Record<string, 'morning' | 'evening' | 'both' | null>
  bonus: boolean
}

export interface StreakState {
  current: number
  best: number
  lastActiveDay: string | null
  shieldWeek: string | null
  awards: number[]
}

export interface GameState {
  v: number
  pet: Pet | null
  createdAt: string
  bowls: number
  energy: number
  energyAt: number
  stage: Stage | null
  weights: WeightEntry[]
  gates: GateRecord[]
  lastGateDay: string | null
  maintenance: boolean
  village: {
    rows: number
    tiles: Tile[]
    bonusStage: number
    specialTiles: TileType[]
  }
  merge: {
    board: (MergeItem | null)[]
    orders: Order[]
    rewardDone: number
    orderDay: string
    delivered: number
    pending: ChainId[]
  }
  today: TodayState
  streak: StreakState
  meta: {
    clockOffsetMs: number
    reduceMotion: boolean
  }
}
