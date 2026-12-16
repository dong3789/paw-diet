import { createContext, useContext, useEffect, useMemo, useReducer, type ReactNode } from 'react'
import { CHAIN_IDS, ECON, STORAGE_KEY, tilePrice } from './config'
import {
  chainItem,
  countItem,
  emptyBoard,
  energyState,
  firstEmptyIndex,
  isUnlocked,
  makeOrder,
  makeStage,
  nowMs,
  pathConnectsToPark,
  rollGenerator,
  today as todayOf,
  uid,
  unlockedCells,
  weekKey,
} from './logic'
import type { ChainId, GameState, MergeItem, Order, Pet, Tile, TileType } from './types'

type Action =
  | { type: 'onboard'; pet: Pet }
  | { type: 'tick' }
  | { type: 'produce'; chain: ChainId }
  | { type: 'merge'; a: number; b: number }
  | { type: 'clean' }
  | { type: 'deliver'; orderId: string }
  | { type: 'buyTile'; tile: TileType; x: number; y: number }
  | { type: 'placeSpecial'; tile: TileType; x: number; y: number }
  | { type: 'moveTile'; id: string; x: number; y: number }
  | { type: 'sellTile'; id: string }
  | { type: 'claimLength' }
  | { type: 'questToggle'; id: string }
  | { type: 'snackAdd'; kcal: number }
  | { type: 'feed'; member: string; slot: 'morning' | 'evening' }
  | { type: 'recordWeight'; kg: number }
  | { type: 'gate'; weight: number; bowls: number; kind: string }
  | { type: 'advanceDays'; days: number }
  | { type: 'setMeta'; reduceMotion?: boolean }
  | { type: 'reset' }

export function createInitialState(): GameState {
  return {
    v: 1,
    pet: null,
    createdAt: new Date().toISOString(),
    bowls: 0,
    energy: ECON.maxEnergy,
    energyAt: Date.now(),
    stage: null,
    weights: [],
    gates: [],
    lastGateDay: null,
    maintenance: false,
    village: { rows: ECON.startRows, tiles: [], bonusStage: -1, specialTiles: [] },
    merge: { board: emptyBoard(), orders: [], rewardDone: 0, orderDay: '', delivered: 0, pending: [] },
    today: { day: '', quests: {}, snackKcal: 0, feeding: {}, bonus: false },
    streak: { current: 0, best: 0, lastActiveDay: null, shieldWeek: null, awards: [] },
    meta: { clockOffsetMs: 0, reduceMotion: false },
  }
}

function freshOrders(state: GameState): Order[] {
  const list: Order[] = []
  for (let i = 0; i < 2; i += 1) list.push(makeOrder(state, false))
  return list
}

function addEnergy(state: GameState, amount: number): GameState {
  const { energy, energyAt } = energyState(state)
  const next = Math.min(ECON.maxEnergy, energy + amount)
  return { ...state, energy: next, energyAt: next >= ECON.maxEnergy ? nowMs(state) : energyAt }
}

function spendEnergy(state: GameState, amount: number): GameState {
  const { energy, energyAt } = energyState(state)
  return { ...state, energy: Math.max(0, energy - amount), energyAt }
}

function placePending(state: GameState): GameState {
  if (!state.merge.pending.length) return state
  const board = [...state.merge.board]
  const limit = unlockedCells(state)
  const pending = [...state.merge.pending]
  while (pending.length) {
    const idx = board.findIndex((cell, i) => !cell && i < limit)
    if (idx < 0) break
    const chain = pending.shift()!
    board[idx] = chainItem(chain, 1)
  }
  return {
    ...state,
    merge: { ...state.merge, board, pending },
  }
}

function rollDay(state: GameState): GameState {
  const day = todayOf(state)
  if (state.today.day === day && state.merge.orderDay === day) return state
  const base: GameState = {
    ...state,
    today: { day, quests: {}, snackKcal: 0, feeding: {}, bonus: false },
    merge: { ...state.merge, rewardDone: 0, orderDay: day },
    streak: { ...state.streak },
  }
  base.merge.orders = freshOrders(base)
  // 연속 기록: 하루를 건너뛰면 주 1회 보호권이 살려 준다.
  const last = state.streak.lastActiveDay
  if (last) {
    const gap = Math.round((Date.parse(day) - Date.parse(last)) / 86_400_000)
    if (gap > 1) {
      const wk = weekKey(day)
      if (state.streak.shieldWeek !== wk) {
        base.streak.shieldWeek = wk
      } else {
        base.streak.current = 0
      }
    }
  }
  return base
}

function touchStreak(state: GameState): GameState {
  const day = todayOf(state)
  const s = state.streak
  if (s.lastActiveDay === day) return state
  let current = s.current
  let shieldWeek = s.shieldWeek
  const last = s.lastActiveDay
  if (!last) current = 1
  else {
    const gap = Math.round((Date.parse(day) - Date.parse(last)) / 86_400_000)
    if (gap === 1) current += 1
    else {
      const wk = weekKey(day)
      if (shieldWeek !== wk) {
        shieldWeek = wk
        current += 1
      } else current = 1
    }
  }
  let bowls = state.bowls
  const awards = [...s.awards]
  if (current >= 3 && !awards.includes(3)) {
    awards.push(3)
    bowls += ECON.streak3
  }
  if (current >= 7 && !awards.includes(7)) {
    awards.push(7)
    bowls += ECON.streak7
  }
  return {
    ...state,
    bowls,
    streak: {
      current,
      best: Math.max(s.best, current),
      lastActiveDay: day,
      shieldWeek,
      awards,
    },
  }
}

function reducer(state: GameState, action: Action): GameState {
  switch (action.type) {
    case 'onboard': {
      const day = todayOf(state)
      const pet = action.pet
      const base: GameState = {
        ...createInitialState(),
        pet,
        bowls: ECON.startBowls,
        energy: ECON.startEnergy,
        energyAt: nowMs(state),
        stage: makeStage(0, pet.startWeight, pet.targetWeight, pet.species),
        weights: [{ id: uid('w'), day, kg: pet.startWeight }],
        lastGateDay: day,
        today: { day, quests: {}, snackKcal: 0, feeding: {}, bonus: false },
        meta: { ...state.meta },
      }
      base.merge = { ...base.merge, orderDay: day, orders: freshOrders(base) }
      return base
    }

    case 'tick': {
      let next = rollDay(state)
      const { energy, energyAt } = energyState(next)
      if (energy !== next.energy || energyAt !== next.energyAt) {
        next = { ...next, energy, energyAt }
      }
      return placePending(next)
    }

    case 'produce': {
      if (energyState(state).energy < ECON.generatorCost) return state
      const idx = firstEmptyIndex(state)
      if (idx < 0) return state
      const board = [...state.merge.board]
      board[idx] = rollGenerator(action.chain)
      return spendEnergy({ ...state, merge: { ...state.merge, board } }, ECON.generatorCost)
    }

    case 'merge': {
      const { a, b } = action
      const board = [...state.merge.board]
      const first = board[a]
      const second = board[b]
      if (!first || !second || a === b) return state
      if (first.chain !== second.chain || first.level !== second.level || first.level >= 4) return state
      if (!isUnlocked(state, a) || !isUnlocked(state, b)) return state
      const merged: MergeItem = {
        id: uid('it'),
        chain: first.chain,
        level: first.level + 1,
        ...(first.gold || second.gold ? { gold: true } : {}),
      }
      board[a] = merged
      board[b] = null
      let next: GameState = { ...state, merge: { ...state.merge, board } }
      if (merged.gold) next = addEnergy(next, 5)
      return next
    }

    case 'clean': {
      const board = state.merge.board.map((cell) => (cell && cell.level === 1 ? null : cell))
      return { ...state, merge: { ...state.merge, board } }
    }

    case 'deliver': {
      const order = state.merge.orders.find((o) => o.id === action.orderId)
      if (!order) return state
      if (countItem(state, order.chain, order.level) < order.count) return state
      const board = [...state.merge.board]
      let removed = 0
      for (let i = 0; i < board.length && removed < order.count; i += 1) {
        const cell = board[i]
        if (cell && cell.chain === order.chain && cell.level === order.level) {
          board[i] = null
          removed += 1
        }
      }
      const sameDay = order.createdDay === todayOf(state)
      const bowls = state.bowls + order.bowls + (sameDay ? ECON.orderSameDayBonus : 0)
      const rewardDone = order.practice ? state.merge.rewardDone : state.merge.rewardDone + 1
      const delivered = state.merge.delivered + 1
      const partial: GameState = {
        ...state,
        bowls,
        merge: { ...state.merge, board, rewardDone, delivered },
      }
      const orders = state.merge.orders.filter((o) => o.id !== order.id)
      const practice = rewardDone >= ECON.rewardOrdersPerDay
      orders.push(makeOrder(partial, practice))
      return { ...partial, merge: { ...partial.merge, orders } }
    }

    case 'buyTile': {
      const price = tilePrice(action.tile)
      if (state.bowls < price) return state
      if (state.village.tiles.some((t) => t.x === action.x && t.y === action.y)) return state
      const occupiedHome = action.x === 0 && action.y === 0
      const park = { x: ECON.boardCols - 1, y: 0 }
      if (occupiedHome || (action.x === park.x && action.y === park.y)) return state
      const tile: Tile = { id: uid('tl'), type: action.tile, x: action.x, y: action.y }
      return {
        ...state,
        bowls: state.bowls - price,
        village: { ...state.village, tiles: [...state.village.tiles, tile] },
      }
    }

    case 'placeSpecial': {
      if (state.village.tiles.some((t) => t.x === action.x && t.y === action.y)) return state
      const specialTiles = [...state.village.specialTiles]
      const idx = specialTiles.indexOf(action.tile)
      if (idx < 0) return state
      specialTiles.splice(idx, 1)
      const tile: Tile = { id: uid('tl'), type: action.tile, x: action.x, y: action.y }
      return {
        ...state,
        village: { ...state.village, tiles: [...state.village.tiles, tile], specialTiles },
      }
    }

    case 'moveTile': {
      if (state.village.tiles.some((t) => t.x === action.x && t.y === action.y)) return state
      return {
        ...state,
        village: {
          ...state.village,
          tiles: state.village.tiles.map((t) => (t.id === action.id ? { ...t, x: action.x, y: action.y } : t)),
        },
      }
    }

    case 'sellTile': {
      const tile = state.village.tiles.find((t) => t.id === action.id)
      if (!tile) return state
      const refund = Math.floor(tilePrice(tile.type) / 2)
      return {
        ...state,
        bowls: state.bowls + refund,
        village: { ...state.village, tiles: state.village.tiles.filter((t) => t.id !== action.id) },
      }
    }

    case 'claimLength': {
      if (!pathConnectsToPark(state)) return state
      const stageIndex = state.stage?.index ?? 0
      if (state.village.bonusStage === stageIndex) return state
      return {
        ...state,
        bowls: state.bowls + ECON.lengthBonus,
        village: { ...state.village, bonusStage: stageIndex },
      }
    }

    case 'questToggle': {
      const quests = { ...state.today.quests }
      const willCheck = !quests[action.id]
      quests[action.id] = willCheck
      if (!willCheck) return { ...state, today: { ...state.today, quests } }
      let next: GameState = { ...state, today: { ...state.today, quests } }
      next = { ...next, bowls: next.bowls + ECON.questBowls }
      next = addEnergy(next, ECON.questEnergy)
      const boxChain = (questBox(action.id) ?? 'food') as ChainId
      next = {
        ...next,
        merge: { ...next.merge, pending: [...next.merge.pending, boxChain, boxChain] },
      }
      next = touchStreak(next)
      const ids = ['weigh-food', 'snack-budget', 'walk', 'water', 'family-check']
      const allDone = ids.every((id) => next.today.quests[id])
      if (allDone && !next.today.bonus) {
        next = { ...next, bowls: next.bowls + ECON.questAllBonus, today: { ...next.today, bonus: true } }
      }
      return placePending(next)
    }

    case 'snackAdd': {
      return { ...state, today: { ...state.today, snackKcal: state.today.snackKcal + Math.max(0, action.kcal) } }
    }

    case 'feed': {
      const current = state.today.feeding[action.member] ?? null
      const nextValue = current === action.slot ? null : current === 'both' ? (action.slot === 'morning' ? 'evening' : 'morning') : current ? 'both' : action.slot
      return {
        ...state,
        today: { ...state.today, feeding: { ...state.today.feeding, [action.member]: nextValue } },
      }
    }

    case 'recordWeight': {
      const day = todayOf(state)
      const kg = Math.round(action.kg * 100) / 100
      const existing = state.weights.findIndex((w) => w.day === day)
      const weights = [...state.weights]
      if (existing >= 0) weights[existing] = { ...weights[existing], kg }
      else weights.push({ id: uid('w'), day, kg })
      return { ...state, weights }
    }

    case 'gate': {
      const stage = state.stage!
      const pet = state.pet!
      const day = todayOf(state)
      const kg = Math.round(action.weight * 100) / 100
      const weights = state.weights.filter((w) => w.day !== day).concat({ id: uid('w'), day, kg })
      const gates = [
        ...state.gates,
        {
          id: uid('g'),
          day,
          kind: action.kind as GameState['gates'][number]['kind'],
          weight: kg,
          fromWeight: stage.startWeight,
          stageIndex: stage.index,
          bowls: action.bowls,
          zoneOpened: true,
        },
      ]
      const reachedFinal = kg <= pet.targetWeight + 1e-6
      const nextStage = makeStage(stage.index + 1, kg, pet.targetWeight, pet.species)
      const rows = Math.min(ECON.maxRows, state.village.rows + ECON.rowsPerGate)
      let next: GameState = {
        ...state,
        bowls: state.bowls + action.bowls,
        weights,
        gates,
        lastGateDay: day,
        maintenance: state.maintenance || reachedFinal,
        stage: reachedFinal ? { index: nextStage.index, startWeight: kg, targetWeight: kg } : nextStage,
        village: {
          ...state.village,
          rows,
          specialTiles: action.kind === 'achieve' ? [...state.village.specialTiles, 'landmark' as TileType] : state.village.specialTiles,
        },
      }
      next = addEnergy(next, 0)
      return next
    }

    case 'advanceDays': {
      const offset = state.meta.clockOffsetMs + action.days * 86_400_000
      return { ...state, meta: { ...state.meta, clockOffsetMs: offset } }
    }

    case 'setMeta':
      return { ...state, meta: { ...state.meta, ...(action.reduceMotion != null ? { reduceMotion: action.reduceMotion } : {}) } }

    case 'reset':
      return createInitialState()

    default:
      return state
  }
}

function questBox(id: string): ChainId | 'any' | null {
  const map: Record<string, ChainId | 'any'> = {
    'weigh-food': 'food',
    'snack-budget': 'veg',
    walk: 'move',
    water: 'water',
    'family-check': 'any',
  }
  const box = map[id]
  if (!box) return null
  if (box === 'any') return CHAIN_IDS[Math.floor(Math.random() * CHAIN_IDS.length)]
  return box
}

/* ---------- persistence ---------- */

function loadState(): GameState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return createInitialState()
    const parsed = JSON.parse(raw) as GameState
    if (!parsed || parsed.v !== 1) return createInitialState()
    return { ...createInitialState(), ...parsed }
  } catch {
    return createInitialState()
  }
}

function saveState(state: GameState) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch {
    /* 저장 공간이 없어도 게임은 계속된다 */
  }
}

interface GameContextValue {
  state: GameState
  dispatch: React.Dispatch<Action>
}

const GameContext = createContext<GameContextValue | null>(null)

export function GameProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, undefined, loadState)

  useEffect(() => {
    saveState(state)
  }, [state])

  useEffect(() => {
    const timer = window.setInterval(() => dispatch({ type: 'tick' }), 5000)
    return () => window.clearInterval(timer)
  }, [])

  const value = useMemo(() => ({ state, dispatch }), [state])
  return <GameContext.Provider value={value}>{children}</GameContext.Provider>
}

export function useGame() {
  const ctx = useContext(GameContext)
  if (!ctx) throw new Error('useGame must be used inside GameProvider')
  return ctx
}

export type { Action }
