import { useEffect, useMemo, useState } from 'react'
import { SPECIES } from '../game/config'
import { WeightStepper } from './WeightStepper'
import { CAUSE_QUESTS, CHECK_QUESTS, judgeGate, latestWeight, today as todayOf, type GateVerdict } from '../game/logic'
import { useGame } from '../game/store'
import { toast } from './toast'

type Step = 'input' | 'verdict' | 'result'

export function GateModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { state, dispatch } = useGame()
  const cfg = SPECIES[state.pet!.species]
  const step = cfg.weightStep
  const todayKg = state.weights.find((w) => w.day === todayOf(state))?.kg
  const latest = todayKg ?? latestWeight(state) ?? state.stage?.startWeight ?? state.pet!.startWeight
  const [kg, setKg] = useState(latest)
  const [phase, setPhase] = useState<Step>('input')
  const [picked, setPicked] = useState<string[]>([])
  const [committed, setCommitted] = useState<{ verdict: GateVerdict; weight: number } | null>(null)

  useEffect(() => {
    if (!open) return
    const recordedToday = state.weights.find((w) => w.day === todayOf(state))?.kg
    setKg(recordedToday ?? latestWeight(state) ?? state.stage?.startWeight ?? latest)
    setPhase('input')
    setPicked([])
    setCommitted(null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const verdict = useMemo(() => judgeGate(state, kg), [state, kg])
  if (!open || !state.stage) return null

  const needPick = verdict.kind === 'maintain' ? 2 : verdict.kind === 'increase' ? 1 : 0
  const options = verdict.kind === 'maintain' ? CHECK_QUESTS : verdict.kind === 'increase' ? CAUSE_QUESTS : []
  const canPass = picked.length === needPick

  const togglePick = (opt: string) => {
    setPicked((prev) => {
      if (prev.includes(opt)) return prev.filter((p) => p !== opt)
      if (needPick === 1) return [opt]
      if (prev.length >= needPick) return [...prev.slice(1), opt]
      return [...prev, opt]
    })
  }

  const commit = () => {
    dispatch({ type: 'recordWeight', kg })
    dispatch({ type: 'gate', weight: kg, bowls: verdict.bowls, kind: verdict.kind })
    setCommitted({ verdict, weight: kg })
    setPhase('result')
    toast(verdict.bowls > 0 ? `밥그릇 +${verdict.bowls}` : '체중을 기록했어요')
  }

  return (
    <div className="sheet-backdrop" role="presentation">
      <div className="sheet gate-modal" role="dialog" aria-modal="true" aria-label="체중 관문">
        <div className="sheet-grab" aria-hidden="true" />

        {phase === 'input' && (
          <>
            <div className="gate-hero">
              <span className="gate-hero-emoji" aria-hidden="true">
                🚪
              </span>
              <div>
                <h2 className="sheet-title no-margin">체중 관문</h2>
                <p className="muted small">
                  {state.maintenance
                    ? '유지 확인은 한 달에 한 번이면 충분해요.'
                    : `이번 목표 ${state.stage?.targetWeight}kg · 시작 ${state.stage?.startWeight}kg`}
                </p>
              </div>
            </div>

            <WeightStepper value={kg} step={step} onChange={setKg} testId="gate-weight" big />

            <p className="note">
              같은 저울, 같은 시간에 재면 가장 정확해요. 숫자가 늘었다고 마을을 뺏지는 않아요.
            </p>
            <div className="btn-row">
              <button type="button" className="btn ghost" onClick={onClose}>
                다음에 할게요
              </button>
              <button type="button" className="btn primary" data-testid="gate-submit" onClick={() => setPhase('verdict')}>
                기록하고 관문 열기
              </button>
            </div>
          </>
        )}

        {phase === 'verdict' && (
          <>
            <h2 className="sheet-title">
              {verdict.kind === 'achieve' ? '황금 관문!' : verdict.kind === 'rapid' ? '조금 빠르게 줄었어요' : '이번 주 결과'}
            </h2>
            <p className="muted small">
              지난 관문 {state.stage?.startWeight}kg → 오늘 {kg}kg
            </p>

            <div className={`branch-card ${verdict.kind}`}>
              <strong>{verdict.title}</strong>
              <p>{verdict.detail}</p>
              {verdict.warning ? <p className="warn">⚠️ {verdict.warning}</p> : null}
              <ul className="reward-list">
                <li>🥣 밥그릇 +{verdict.bowls}{verdict.kind === 'rapid' ? ' (이번엔 쉬어가요)' : ''}</li>
                <li>🗺️ 다음 구역 열림</li>
                <li>{verdict.grantsSpecialTile ? '🏛️ 스테이지 랜드마크 지급' : '🏛️ 랜드마크는 다음 황금 관문에서'}</li>
              </ul>
            </div>

            {options.length > 0 && (
              <div className="pick-block">
                <h3>
                  {verdict.kind === 'maintain' ? '점검 퀘스트 2개 고르기' : '다음 주에 바꿀 행동 1개 고르기'}
                  <span className="muted small"> ({picked.length}/{needPick})</span>
                </h3>
                <div className="chip-wrap">
                  {options.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      className={`chip ${picked.includes(opt) ? 'chip-on' : ''}`}
                      onClick={() => togglePick(opt)}
                    >
                      {picked.includes(opt) ? '✓ ' : ''}
                      {opt}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {verdict.kind === 'rapid' && (
              <p className="note">
                {state.pet!.species === 'cat'
                  ? '고양이는 1~2일 굶는 것만으로도 지방간 위험이 생겨요. 급격한 절식은 절대 피하고, 지금 급여량을 유지해 주세요.'
                  : '급격한 감량은 근육 손실로 이어질 수 있어요. 다음 주는 조금 천천히 가요.'}
              </p>
            )}

            <div className="btn-row">
              <button type="button" className="btn ghost" onClick={onClose}>
                다시 잴게요
              </button>
              <button type="button" className="btn primary" data-testid="gate-pass" disabled={!canPass} onClick={commit}>
                {needPick > 0 ? (canPass ? '관문 열기' : `${needPick}개를 골라 주세요`) : '관문 열기'}
              </button>
            </div>
          </>
        )}

        {phase === 'result' && committed && (
          <>
            <div className="gate-result-emoji" aria-hidden="true">
              {committed.verdict.kind === 'achieve' ? '🎉' : committed.verdict.kind === 'rapid' ? '🌿' : '🚪'}
            </div>
            <h2 className="sheet-title center" data-testid="gate-result">
              새 구역이 열렸어요
            </h2>
            <p className="center muted">
              {committed.weight}kg 기록 · {state.pet!.name}와 새 길을 걸어 볼까요?
            </p>
            <ul className="reward-list center-list">
              <li>🥣 밥그릇 +{committed.verdict.bowls}</li>
              <li>🗺️ 마을 아래 2줄 확장</li>
              {committed.verdict.grantsSpecialTile ? <li>🏛️ 랜드마크 타일 1개 (마을 탭에서 배치)</li> : null}
            </ul>
            {committed.verdict.warning ? <p className="warn center">{committed.verdict.warning}</p> : null}
            <button type="button" className="btn primary wide" onClick={onClose}>
              마을 구경하러 가기
            </button>
          </>
        )}
      </div>
    </div>
  )
}
