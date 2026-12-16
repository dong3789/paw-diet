import { ECON, ORDER_CHAINS, ORDER_LINES, RESIDENTS, SPECIES } from './config'
import type {
  ChainId,
  GateKind,
  GameState,
  MergeItem,
  Order,
  Species,
  Stage,
  Tile,
  TileType,
} from './types'

/* ---------- numbers & dates ---------- */

export const round2 = (n: number) => Math.round(n * 100) / 100
export const round1 = (n: number) => Math.round(n * 10) / 10
export const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n))

export function dayOf(ms: number): string {
  const d = new Date(ms)
  const y = d.getFullYear()
  const m = `${d.getMonth() + 1}`.padStart(2, '0')
  const dd = `${d.getDate()}`.padStart(2, '0')
  return `${y}-${m}-${dd}`
}

export function dayToMs(day: string): number {
  const [y, m, d] = day.split('-').map(Number)
  return new Date(y, m - 1, d).getTime()
}

export function daysBetween(from: string, to: string): number {
  return Math.round((dayToMs(to) - dayToMs(from)) / 86_400_000)
}

export function addDays(day: string, n: number): string {
  return dayOf(dayToMs(day) + n * 86_400_000)
}

export function weekKey(day: string): string {
  const ms = dayToMs(day)
  const d = new Date(ms)
  const dow = (d.getDay() + 6) % 7 // Monday = 0
  return addDays(day, -dow)
}

export function nowMs(state: GameState): number {
  return Date.now() + state.meta.clockOffsetMs
}

export function today(state: GameState): string {
  return dayOf(nowMs(state))
}

export function uid(prefix = 'id'): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}`
}

/* ---------- stage / weight math ---------- */

export function stageWidth(targetWeight: number, species: Species): number {
  const cfg = SPECIES[species]
  const raw = targetWeight * cfg.weeklyPct
  const stepped = Math.round(raw / cfg.widthStep) * cfg.widthStep
  return round2(clamp(stepped, cfg.widthMin, cfg.widthMax))
}

export function makeStage(index: number, startWeight: number, finalTarget: number, species: Species): Stage {
  const width = stageWidth(finalTarget, species)
  const target = Math.max(round2(startWeight - width), finalTarget)
  return { index, startWeight: round2(startWeight), targetWeight: round2(target) }
}

export function latestWeight(state: GameState): number | null {
  if (!state.weights.length) return null
  return [...state.weights].sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0)).at(-1)!.kg
}

export function stageProgress(stage: Stage | null, kg: number | null): number {
  if (!stage || kg == null) return 0
  const span = stage.startWeight - stage.targetWeight
  if (span <= 0.001) return 100
  return clamp(Math.round(((stage.startWeight - kg) / span) * 100), 0, 100)
}

/** 하루 목표 열량의 시작점 — RER = 70 × 목표kg^0.75 */
export function rer(targetKg: number): number {
  return 70 * Math.pow(targetKg, 0.75)
}

export interface FeedingPlan {
  dailyKcal: number
  snackKcal: number
  foodKcal: number
  gramsPerDay: number | null
  gramsPerMeal: number | null
}

export function feedingPlan(state: GameState): FeedingPlan | null {
  const pet = state.pet
  if (!pet) return null
  const dailyKcal = Math.round(rer(pet.targetWeight))
  const snackKcal = Math.round(dailyKcal * 0.1)
  const foodKcal = dailyKcal - snackKcal
  const gramsPerDay =
    pet.foodKcalPerKg && pet.foodKcalPerKg > 0 ? Math.round((foodKcal / pet.foodKcalPerKg) * 1000) : null
  const gramsPerMeal = gramsPerDay ? Math.round(gramsPerDay / Math.max(1, pet.mealsPerDay)) : null
  return { dailyKcal, snackKcal, foodKcal, gramsPerDay, gramsPerMeal }
}

/* ---------- gate ---------- */

export interface GateVerdict {
  kind: GateKind
  bowls: number
  opensZone: boolean
  grantsSpecialTile: boolean
  warning: string | null
  title: string
  detail: string
}

export function gateReadyDay(state: GameState): string | null {
  if (!state.lastGateDay) return null
  const interval = state.maintenance ? ECON.maintenanceIntervalDays : ECON.gateIntervalDays
  return addDays(state.lastGateDay, interval)
}

export function gateIsOpen(state: GameState): boolean {
  const ready = gateReadyDay(state)
  if (!ready) return true
  return daysBetween(ready, today(state)) >= 0
}

export function judgeGate(state: GameState, weight: number): GateVerdict {
  const stage = state.stage!
  const cfg = SPECIES[state.pet!.species]
  const tol = Math.max(0.1, round2(stage.startWeight * 0.002))
  const dropPct = (stage.startWeight - weight) / stage.startWeight
  const rapid = dropPct > cfg.rapidPct
  const verdict = (kind: GateKind, bowls: number, grantsSpecialTile: boolean, warning: string | null, title: string, detail: string): GateVerdict => ({
    kind,
    bowls,
    opensZone: true,
    grantsSpecialTile,
    warning,
    title,
    detail,
  })

  if (rapid) {
    return verdict(
      'rapid',
      0,
      false,
      cfg.safety,
      '관문이 열렸어요',
      '빠르게 줄었어요. 같은 저울로 다시 재 보고, 가능하면 수의사와 상담해 보세요. 이번에는 추가 밥그릇을 드리지 않아요.',
    )
  }
  if (weight <= stage.targetWeight + 1e-6) {
    return verdict(
      'achieve',
      ECON.gateAchieve,
      true,
      null,
      '황금 관문이 열렸어요',
      `목표 ${stage.targetWeight}kg을 지났어요. 새 구역과 스테이지 랜드마크를 드려요.`,
    )
  }
  if (weight <= stage.startWeight + tol + 1e-6) {
    return verdict(
      'maintain',
      ECON.gateMaintain,
      false,
      null,
      '관문을 지나갈 수 있어요',
      '유지했거나 조금 줄었어요. 점검 퀘스트 2개를 고르면 다음 구역이 열려요.',
    )
  }
  return verdict(
    'increase',
    ECON.gateIncrease,
    false,
    null,
    '관문을 지나갈 수 있어요',
    '이번 주는 조금 늘었어요. 벌칙은 없어요. 원인을 찾고 다음 주에 바꿀 행동 하나만 골라요.',
  )
}

export const CHECK_QUESTS = [
  '지난주 간식 기록 확인하기',
  '사료량 다시 계산하기',
  '가족 중복 급여 여부 확인하기',
  '산책 횟수와 시간 확인하기',
]

export const CAUSE_QUESTS = [
  '간식이 늘었는지 체크하기',
  '가족 중 누가 추가로 줬는지 체크하기',
  '산책이 줄었는지 체크하기',
  '다음 주에 바꿀 행동 1개 고르기',
]

/* ---------- energy ---------- */

export function energyState(state: GameState): {
  energy: number
  energyAt: number
  nextInMs: number
} {
  const now = nowMs(state)
  const perPoint = 60_000 / ECON.energyPerMin
  if (state.energy >= ECON.maxEnergy) return { energy: state.energy, energyAt: now, nextInMs: perPoint }
  const gained = Math.floor((now - state.energyAt) / perPoint)
  const energy = Math.min(ECON.maxEnergy, state.energy + Math.max(0, gained))
  const energyAt = energy >= ECON.maxEnergy ? now : state.energyAt + Math.max(0, gained) * perPoint
  const nextInMs = Math.max(0, perPoint - (now - energyAt))
  return { energy, energyAt, nextInMs }
}

/* ---------- merge board ---------- */

export function emptyBoard(): (MergeItem | null)[] {
  return Array.from({ length: ECON.boardCols * ECON.boardRows }, () => null as MergeItem | null)
}

export function unlockedCells(state: GameState): number {
  const gatePasses = state.gates.length
  return Math.min(
    ECON.boardCols * ECON.boardRows,
    ECON.startCells + Math.min(8, Math.floor(state.merge.delivered / 4) + gatePasses),
  )
}

export function isUnlocked(state: GameState, index: number): boolean {
  return index < unlockedCells(state)
}

export function firstEmptyIndex(state: GameState): number {
  const limit = unlockedCells(state)
  for (let i = 0; i < limit; i += 1) if (!state.merge.board[i]) return i
  return -1
}

export function mergeablePair(board: (MergeItem | null)[]): [number, number] | null {
  for (let i = 0; i < board.length; i += 1) {
    const a = board[i]
    if (!a || a.level >= 4) continue
    for (let j = i + 1; j < board.length; j += 1) {
      const b = board[j]
      if (b && b.chain === a.chain && b.level === a.level) return [i, j]
    }
  }
  return null
}

export function chainItem(chain: ChainId, level: number, gold = false): MergeItem {
  return { id: uid('it'), chain, level, ...(gold ? { gold: true } : {}) }
}

export function rollGenerator(chain: ChainId): MergeItem {
  const gold = Math.random() < ECON.goldChance
  if (chain !== 'water' && Math.random() < ECON.waterSplashChance) {
    return chainItem('water', 1, gold)
  }
  const level = Math.random() < ECON.generatorLevel2Chance ? 2 : 1
  return chainItem(chain, level, gold)
}

/* ---------- orders ---------- */

export function makeOrder(state: GameState, practice: boolean): Order {
  const pet = state.pet!
  const stageIndex = state.stage?.index ?? 0
  const pool = RESIDENTS[state.pet!.species]
  const resident = pool[Math.floor(Math.random() * pool.length)]
  const chain = ORDER_CHAINS[Math.floor(Math.random() * ORDER_CHAINS.length)]
  const roll = Math.random()

  let level = 3
  let count = 1
  let bowls = ECON.orderLevel3
  if (stageIndex >= 2 && roll > 0.66) {
    level = 4
    bowls = ECON.orderLevel4
  } else if (stageIndex >= 1 && roll > 0.45) {
    level = 3
    count = 2
    bowls = ECON.orderComposite
  }
  if (practice) bowls = ECON.practiceBowls

  const lines = ORDER_LINES[chain][pet.species]
  const line = lines[Math.floor(Math.random() * lines.length)]
  return {
    id: uid('od'),
    resident: resident.name,
    emoji: resident.emoji,
    line,
    chain,
    level,
    count,
    bowls,
    practice,
    createdDay: today(state),
  }
}

export function countItem(state: GameState, chain: ChainId, level: number): number {
  return state.merge.board.filter((c) => c && c.chain === chain && c.level === level).length
}

/* ---------- village ---------- */

export const HOUSE_POS = { x: 0, y: 0 }
/** 개집과 공원은 첫 줄에 고정한다. 구역이 늘어나도 위치가 바뀌지 않아 길이 끊기지 않는다. */
export const PARK_POS = { x: ECON.boardCols - 1, y: 0 }
export function parkPos(): { x: number; y: number } {
  return PARK_POS
}

export function tileAt(tiles: Tile[], x: number, y: number): Tile | undefined {
  return tiles.find((t) => t.x === x && t.y === y)
}

/** 개집에서 시작해 길 타일을 따라 공원까지 이어졌는지 확인한다. */
export function pathConnectsToPark(state: GameState): boolean {
  const rows = state.village.rows
  const cols = ECON.boardCols
  const park = parkPos()
  const paths = new Set(
    state.village.tiles.filter((t) => t.type === 'path').map((t) => `${t.x},${t.y}`),
  )
  paths.add(`${HOUSE_POS.x},${HOUSE_POS.y}`)
  paths.add(`${park.x},${park.y}`)
  const seen = new Set<string>(['0,0'])
  const queue: [number, number][] = [[HOUSE_POS.x, HOUSE_POS.y]]
  while (queue.length) {
    const [x, y] = queue.shift()!
    if (x === park.x && y === park.y) return true
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const nx = x + dx
      const ny = y + dy
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue
      const key = `${nx},${ny}`
      if (seen.has(key) || !paths.has(key)) continue
      seen.add(key)
      queue.push([nx, ny])
    }
  }
  return false
}

export function pathCells(state: GameState): { x: number; y: number }[] {
  const park = parkPos()
  return state.village.tiles
    .filter((t) => t.type === 'path' && !(t.x === park.x && t.y === park.y))
    .map((t) => ({ x: t.x, y: t.y }))
}

export function tilesUsed(state: GameState): Set<string> {
  const set = new Set<string>()
  set.add(`${HOUSE_POS.x},${HOUSE_POS.y}`)
  const park = parkPos()
  set.add(`${park.x},${park.y}`)
  state.village.tiles.forEach((t) => set.add(`${t.x},${t.y}`))
  return set
}

/* ---------- misc ---------- */

export function formatRelative(day: string, ref: string): string {
  const diff = daysBetween(day, ref)
  if (diff === 0) return '오늘'
  if (diff === 1) return '어제'
  return `${diff}일 전`
}

export function energyLabel(nextInMs: number): string {
  const totalSec = Math.ceil(nextInMs / 1000)
  const m = Math.floor(totalSec / 60)
  const s = totalSec % 60
  return `${m}:${`${s}`.padStart(2, '0')}`
}

export function speciesCfg(state: GameState) {
  return SPECIES[state.pet!.species]
}

export function specialTileAvailable(state: GameState): TileType | null {
  return state.village.specialTiles[0] ?? null
}
