import { useEffect, useMemo, useState } from 'react'
import { GateModal } from '../components/GateModal'
import { Sheet } from '../components/Sheet'
import { toast } from '../components/toast'
import { ECON, SPECIES, TILE_ORDER, TILE_BASE, tileLabel, tilePrice } from '../game/config'
import {
  dayOf,
  daysBetween,
  gateIsOpen,
  gateReadyDay,
  nowMs,
  pathCells,
  pathConnectsToPark,
  tileAt,
  tilesUsed,
} from '../game/logic'
import { useGame } from '../game/store'
import type { Tile, TileType } from '../game/types'

const PARK = { x: ECON.boardCols - 1, y: 0 }

export function Village() {
  const { state, dispatch } = useGame()
  const cfg = SPECIES[state.pet!.species]
  const [placing, setPlacing] = useState<{ type: TileType; free: boolean } | null>(null)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [movingId, setMovingId] = useState<string | null>(null)
  const [gateOpen, setGateOpen] = useState(false)
  const [heart, setHeart] = useState(0)
  const [shopOpen, setShopOpen] = useState(false)

  const rows = state.village.rows
  const paths = useMemo(() => pathCells(state), [state])
  const [petCell, setPetCell] = useState({ x: 0, y: 0 })

  useEffect(() => {
    if (state.meta.reduceMotion) return
    const timer = window.setInterval(() => {
      const options = paths.length ? paths : [{ x: 0, y: 0 }]
      setPetCell(options[Math.floor(Math.random() * options.length)])
    }, 1800)
    return () => window.clearInterval(timer)
  }, [paths, state.meta.reduceMotion])

  const used = tilesUsed(state)
  const selected = state.village.tiles.find((t) => t.id === selectedId) ?? null
  const connected = pathConnectsToPark(state)
  const bonusAvailable = connected && state.village.bonusStage !== (state.stage?.index ?? 0)
  const ready = gateReadyDay(state)
  const gateNow = gateIsOpen(state)
  const daysLeft = ready ? daysBetween(dayOf(nowMs(state)), ready) : 0
  const stageNo = (state.stage?.index ?? 0) + 1

  const onCell = (x: number, y: number) => {
    const cellUsed = used.has(`${x},${y}`)
    if (placing) {
      if (cellUsed) return
      if (placing.free) dispatch({ type: 'placeSpecial', tile: placing.type, x, y })
      else {
        dispatch({ type: 'buyTile', tile: placing.type, x, y })
        toast(`🥣 -${tilePrice(placing.type)} · ${tileLabel(placing.type, state.pet!.species)} 배치`)
      }
      setPlacing(null)
      setShopOpen(false)
      return
    }
    if (movingId) {
      if (cellUsed) return
      dispatch({ type: 'moveTile', id: movingId, x, y })
      setMovingId(null)
      toast('무료로 옮겼어요')
      return
    }
    const tile = tileAt(state.village.tiles, x, y)
    if (tile) setSelectedId(tile.id)
  }

  const startPlacing = (type: TileType, free = false) => {
    setPlacing({ type, free })
    setSelectedId(null)
    setShopOpen(false)
  }

  const sell = (tile: Tile) => {
    dispatch({ type: 'sellTile', id: tile.id })
    toast(`🥣 +${Math.floor(tilePrice(tile.type) / 2)} · 되팔기`)
    setSelectedId(null)
  }

  return (
    <div className="screen-inner">
      <div className="section-head">
        <div>
          <h1 className="h1">{cfg.label} 마을</h1>
          <p className="muted small">
            {connected ? '개집에서 공원까지 길이 이어졌어요 🎉' : `${cfg.pathName}으로 ${cfg.homeName}와 공원을 이어 보세요`}
          </p>
        </div>
        <button type="button" className="btn tiny" onClick={() => setShopOpen(true)} data-testid="open-shop">
          타일 상점
        </button>
      </div>

      {placing ? (
        <div className="banner">
          <span>
            {TILE_BASE[placing.type].emoji} {tileLabel(placing.type, state.pet!.species)}
            {placing.free ? ' (선물)' : ` ${tilePrice(placing.type)}개`} · 빈 칸을 탭하세요
          </span>
          <button type="button" className="btn tiny ghost" onClick={() => setPlacing(null)}>
            취소
          </button>
        </div>
      ) : null}
      {movingId ? (
        <div className="banner">
          <span>이동할 빈 칸을 탭하세요 (무료)</span>
          <button type="button" className="btn tiny ghost" onClick={() => setMovingId(null)}>
            취소
          </button>
        </div>
      ) : null}

      <div className="grid" style={{ gridTemplateColumns: `repeat(${ECON.boardCols}, 1fr)` }} data-testid="village-grid">
        {Array.from({ length: rows * ECON.boardCols }).map((_, i) => {
          const x = i % ECON.boardCols
          const y = Math.floor(i / ECON.boardCols)
          const tile = tileAt(state.village.tiles, x, y)
          const isHome = x === 0 && y === 0
          const isPark = x === PARK.x && y === PARK.y
          const hasPet = petCell.x === x && petCell.y === y
          return (
            <button
              key={i}
              type="button"
              className={`cell ${tile ? 'cell-filled' : ''} ${isHome || isPark ? 'cell-fixed' : ''} ${
                placing || movingId ? 'cell-target' : ''
              }`}
              onClick={() => onCell(x, y)}
              data-testid={`cell-${x}-${y}`}
              aria-label={
                isHome
                  ? cfg.homeName
                  : isPark
                    ? cfg.parkName
                    : tile
                      ? tileLabel(tile.type, state.pet!.species)
                      : '빈 칸'
              }
            >
              {isHome ? (
                <span className="cell-emoji">{cfg.homeEmoji}</span>
              ) : isPark ? (
                <span className="cell-emoji">{state.pet!.species === 'cat' ? '☀️' : '🌳'}</span>
              ) : tile ? (
                <span
                  className={`cell-emoji ${tile.type === 'path' ? 'path-emoji' : ''}`}
                  data-testid={`tile-${tile.x}-${tile.y}`}
                >
                  {TILE_BASE[tile.type].emoji}
                </span>
              ) : null}
              {hasPet ? (
                <span
                  className={`pet ${state.meta.reduceMotion ? 'pet-still' : ''}`}
                  onClick={(e) => {
                    e.stopPropagation()
                    setHeart((h) => h + 1)
                  }}
                  role="button"
                  aria-label={`${state.pet!.name} 쓰다듬기`}
                >
                  {cfg.emoji}
                </span>
              ) : null}
              {hasPet && heart > 0 ? (
                <span className="heart" key={heart}>
                  ❤️
                </span>
              ) : null}
            </button>
          )
        })}
      </div>

      <div className="row-2 gap">
        <button
          type="button"
          className="mini-card"
          onClick={() => {
            if (bonusAvailable) {
              dispatch({ type: 'claimLength' })
              toast(`🥣 +${ECON.lengthBonus} · 길 연결 보너스`)
            }
          }}
          disabled={!bonusAvailable}
          data-testid="length-bonus"
        >
          <strong>{bonusAvailable ? `길 연결 보너스 +${ECON.lengthBonus}` : '길 연결 보너스'}</strong>
          <span className="muted small">
            {bonusAvailable ? '받아 가세요' : connected ? '이번 스테이지 수령 완료' : `${cfg.pathName}을 이어 주세요`}
          </span>
        </button>
        <button
          type="button"
          className="mini-card gate-card"
          onClick={() => (gateNow ? setGateOpen(true) : undefined)}
          disabled={!gateNow}
          data-testid="gate-open"
        >
          <strong>🚪 스테이지 {stageNo} 관문</strong>
          <span className="muted small">{gateNow ? '관문이 열렸어요' : `${Math.max(0, daysLeft)}일 뒤에 열려요`}</span>
        </button>
      </div>

      {state.village.specialTiles.length > 0 ? (
        <button
          type="button"
          className="special-tile"
          onClick={() => startPlacing(state.village.specialTiles[0], true)}
        >
          🏛️ {tileLabel(state.village.specialTiles[0], state.pet!.species)} 선물 도착 · 배치하기
        </button>
      ) : null}

      <Sheet
        open={shopOpen}
        title="타일 상점"
        onClose={() => setShopOpen(false)}
        footer={<p className="muted small center">이동·재배치는 무료, 되팔기는 50% 환급이에요.</p>}
      >
        <div className="shop-list">
          {TILE_ORDER.map((type) => {
            const price = tilePrice(type)
            const disabled = state.bowls < price
            return (
              <button
                key={type}
                type="button"
                className="shop-item"
                disabled={disabled}
                onClick={() => startPlacing(type)}
                data-testid={`shop-${type}`}
              >
                <span className="shop-emoji">{TILE_BASE[type].emoji}</span>
                <span className="shop-name">{tileLabel(type, state.pet!.species)}</span>
                <span className={`shop-price ${disabled ? 'muted' : ''}`}>🥣 {price}</span>
              </button>
            )
          })}
        </div>
      </Sheet>

      <Sheet open={!!selected} title={selected ? tileLabel(selected.type, state.pet!.species) : ''} onClose={() => setSelectedId(null)}>
        {selected ? (
          <div className="col gap">
            <p className="muted small">
              {TILE_BASE[selected.type].emoji} 위치 ({selected.x + 1}, {selected.y + 1}) · 구매가 {tilePrice(selected.type)}개
            </p>
            <button
              type="button"
              className="btn"
              onClick={() => {
                setMovingId(selected.id)
                setSelectedId(null)
              }}
            >
              다른 칸으로 옮기기 (무료)
            </button>
            <button type="button" className="btn danger" onClick={() => sell(selected)} data-testid="sell-tile">
              되팔기 (+{Math.floor(tilePrice(selected.type) / 2)})
            </button>
          </div>
        ) : null}
      </Sheet>

      <GateModal open={gateOpen} onClose={() => setGateOpen(false)} />
    </div>
  )
}
