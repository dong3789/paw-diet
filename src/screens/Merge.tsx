import { useMemo, useRef, useState } from 'react'
import { toast } from '../components/toast'
import { CHAIN_IDS, CHAIN_META, ECON, SPECIES } from '../game/config'
import {
  countItem,
  energyLabel,
  energyState,
  firstEmptyIndex,
  isUnlocked,
  mergeablePair,
  today as todayOf,
  unlockedCells,
} from '../game/logic'
import { useGame } from '../game/store'
import type { ChainId, Order } from '../game/types'

const LEVEL_EMOJI: Record<ChainId, string[]> = {
  food: ['🟤', '🌾', '🥣', '🍲'],
  veg: ['🌱', '🌿', '🥦', '🧺'],
  move: ['🐾', '🦮', '🗺️', '🎟️'],
  water: ['💧', '🥛', '🫗', '⛲'],
}
const CAT_MOVE_EMOJI = ['🐾', '🪶', '🗺️', '🏰']

function itemEmoji(chain: ChainId, level: number, species: 'dog' | 'cat') {
  const set = chain === 'move' && species === 'cat' ? CAT_MOVE_EMOJI : LEVEL_EMOJI[chain]
  return set[Math.min(level, 4) - 1]
}

function itemName(chain: ChainId, level: number, species: 'dog' | 'cat') {
  return SPECIES[species].chains[chain][Math.min(level, 4) - 1]
}

function OrderCard({ order, onDeliver }: { order: Order; onDeliver: () => void }) {
  const { state } = useGame()
  const species = state.pet!.species
  const have = countItem(state, order.chain, order.level)
  const enough = have >= order.count
  const sameDay = order.createdDay === todayOf(state)

  return (
    <div className={`order-card ${order.practice ? 'practice' : ''}`} data-testid="order-card">
      <div className="order-head">
        <span className="order-emoji" aria-hidden="true">
          {order.emoji}
        </span>
        <div>
          <strong>{order.resident}</strong>
          <p className="muted tiny">{order.line}</p>
        </div>
        {order.practice ? <span className="tag-practice">연습</span> : null}
      </div>
      <div className="order-need">
        <span>
          {itemEmoji(order.chain, order.level, species)} {itemName(order.chain, order.level, species)} {order.count}개
        </span>
        <span className={enough ? 'ok' : 'muted'}>
          {Math.min(have, order.count)}/{order.count}
        </span>
      </div>
      <div className="order-foot">
        <span className="reward">
          🥣 +{order.bowls}
          {sameDay && !order.practice ? <em> 당일 +{ECON.orderSameDayBonus}</em> : null}
        </span>
        <button type="button" className="btn tiny primary" disabled={!enough} onClick={onDeliver} data-testid="order-deliver">
          {enough ? '납품' : `${order.count - have}개 더`}
        </button>
      </div>
    </div>
  )
}

export function Merge() {
  const { state, dispatch } = useGame()
  const species = state.pet!.species
  const [selected, setSelected] = useState<number | null>(null)
  const dragFrom = useRef<number | null>(null)
  const { energy, nextInMs } = energyState(state)
  const board = state.merge.board
  const limit = unlockedCells(state)
  const boardFull = firstEmptyIndex(state) < 0
  const pair = useMemo(() => mergeablePair(board), [board])
  const mergeableIds = useMemo(() => {
    const ids = new Set<string>()
    board.forEach((cell) => {
      if (!cell || cell.level >= 4) return
      const twin = board.filter((c) => c && c.chain === cell.chain && c.level === cell.level)
      if (twin.length >= 2) ids.add(cell.id)
    })
    return ids
  }, [board])

  const attemptMerge = (a: number, b: number) => {
    const first = board[a]
    const second = board[b]
    if (!first || !second) return false
    if (first.chain !== second.chain || first.level !== second.level || first.level >= 4) return false
    const willBeGold = first.gold || second.gold
    dispatch({ type: 'merge', a, b })
    if (willBeGold) toast('✨ 황금 아이템! 에너지 +5')
    return true
  }

  const onTap = (index: number) => {
    if (!isUnlocked(state, index)) return
    const cell = board[index]
    if (!cell) {
      setSelected(null)
      return
    }
    if (selected == null) {
      setSelected(index)
      return
    }
    if (selected === index) {
      setSelected(null)
      return
    }
    if (!attemptMerge(selected, index)) setSelected(index)
    else setSelected(null)
  }

  const produce = (chain: ChainId) => {
    if (energy < ECON.generatorCost) {
      toast('⚡ 에너지가 부족해요. 3분에 1씩 회복돼요.')
      return
    }
    if (boardFull) {
      toast('보드가 가득 찼어요. 같은 아이템을 먼저 합쳐 주세요.')
      return
    }
    dispatch({ type: 'produce', chain })
  }

  const deliver = (order: Order) => {
    dispatch({ type: 'deliver', orderId: order.id })
    toast(`🥣 +${order.bowls}${order.createdDay === todayOf(state) && !order.practice ? ` (당일 +${ECON.orderSameDayBonus})` : ''}`)
  }

  return (
    <div className="screen-inner">
      <div className="section-head">
        <div>
          <h1 className="h1">merge</h1>
          <p className="muted small">같은 아이템 2개를 합쳐 주문을 채워요 · 보상 주문 {state.merge.rewardDone}/{ECON.rewardOrdersPerDay}</p>
        </div>
      </div>

      <div className="orders">
        {state.merge.orders.map((order) => (
          <OrderCard key={order.id} order={order} onDeliver={() => deliver(order)} />
        ))}
      </div>

      <div className="energy-bar">
        <span>
          ⚡ {energy}/100
          {energy < 100 ? <em className="muted"> · 다음 +1 {energyLabel(nextInMs)}</em> : null}
        </span>
        <span className="muted tiny">생산 1회 ⚡{ECON.generatorCost}</span>
      </div>

      <div className={`board ${boardFull ? 'board-full' : ''}`} data-testid="merge-board" style={{ gridTemplateColumns: `repeat(${ECON.boardCols}, 1fr)` }}>
        {board.map((cell, i) => {
          const unlocked = i < limit
          const selectedHere = selected === i
          const mergeable = mergeableIds.has(cell?.id ?? '') && (boardFull || selected != null)
          return (
            <button
              key={i}
              type="button"
              className={`mcell ${!unlocked ? 'mcell-locked' : ''} ${selectedHere ? 'mcell-selected' : ''} ${
                mergeable ? 'mcell-mergeable' : ''
              } ${cell?.gold ? 'mcell-gold' : ''}`}
              data-testid={`mcell-${i}`}
              disabled={!unlocked}
              onPointerDown={() => {
                if (cell && unlocked) dragFrom.current = i
              }}
              onPointerUp={() => {
                const from = dragFrom.current
                dragFrom.current = null
                if (from != null && from !== i && unlocked) {
                  if (attemptMerge(from, i)) setSelected(null)
                }
              }}
              onClick={() => onTap(i)}
              aria-label={
                unlocked
                  ? cell
                    ? `${itemName(cell.chain, cell.level, species)} ${cell.level}단계`
                    : '빈 칸'
                  : '잠긴 칸'
              }
            >
              {!unlocked ? (
                <span className="mcell-lock" aria-hidden="true">
                  🕸️
                </span>
              ) : cell ? (
                <>
                  <span className="mcell-emoji">{itemEmoji(cell.chain, cell.level, species)}</span>
                  <span className="mcell-level">Lv{cell.level}</span>
                  {cell.gold ? <span className="mcell-star">✨</span> : null}
                </>
              ) : null}
            </button>
          )
        })}
      </div>

      <div className="generators">
        {CHAIN_IDS.filter((c) => c !== 'water').map((chain) => (
          <button
            key={chain}
            type="button"
            className="generator"
            onClick={() => produce(chain)}
            disabled={energy < ECON.generatorCost || boardFull}
            data-testid={`gen-${chain}`}
          >
            <span className="gen-emoji">
              {chain === 'food' ? '🍚' : chain === 'veg' ? '🥬' : SPECIES[species].generatorEmoji}
            </span>
            <span className="gen-name">
              {chain === 'food' ? '사료 봉투' : chain === 'veg' ? '채소 상자' : SPECIES[species].generatorName}
            </span>
            <span className="gen-cost">⚡{ECON.generatorCost}</span>
          </button>
        ))}
      </div>

      <div className="row-2 gap">
        <button
          type="button"
          className="btn ghost"
          onClick={() => {
            dispatch({ type: 'clean' })
            toast('1단계 재료를 정리했어요')
          }}
          data-testid="clean-board"
        >
          1단계 정리
        </button>
        <button
          type="button"
          className="btn ghost"
          onClick={() => {
            if (pair) toast(`같은 아이템이 ${pair.length ? '2' : '0'}개 있어요. 합쳐 보세요!`)
          }}
        >
          합칠 수 있는 쌍 {pair ? '있음' : '없음'}
        </button>
      </div>
      <p className="note small">
        {CHAIN_META.move.emoji} {SPECIES[species].moveLabel} · 물방울은 가끔 다른 생산기에서도 나와요.
        {state.merge.pending.length ? ` 보관함에 재료 ${state.merge.pending.length}개가 기다리고 있어요.` : ''}
      </p>
    </div>
  )
}
