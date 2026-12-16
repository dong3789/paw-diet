import { useState } from 'react'
import { GateModal } from '../components/GateModal'
import { WeightStepper } from '../components/WeightStepper'
import { WeightChart } from '../components/WeightChart'
import { toast } from '../components/toast'
import { SPECIES } from '../game/config'
import {
  dayOf,
  daysBetween,
  formatRelative,
  gateIsOpen,
  gateReadyDay,
  latestWeight,
  nowMs,
  stageProgress,
} from '../game/logic'
import { useGame } from '../game/store'

const KIND_LABEL: Record<string, string> = {
  achieve: '황금 관문',
  maintain: '유지·소폭 감소',
  increase: '원인 찾기',
  rapid: '빠른 감소 · 재측정 안내',
}

export function Log() {
  const { state, dispatch } = useGame()
  const pet = state.pet!
  const cfg = SPECIES[pet.species]
  const step = cfg.weightStep
  const latest = latestWeight(state)
  const [kg, setKg] = useState(latest ?? pet.startWeight)
  const [gateOpen, setGateOpen] = useState(false)
  const [toolsOpen, setToolsOpen] = useState(false)

  const ready = gateReadyDay(state)
  const open = gateIsOpen(state)
  const daysLeft = ready ? daysBetween(dayOf(nowMs(state)), ready) : 0
  const progress = stageProgress(state.stage, latest)

  const save = () => {
    dispatch({ type: 'recordWeight', kg })
    toast('체중을 기록했어요')
  }

  return (
    <div className="screen-inner">
      <div className="section-head">
        <div>
          <h1 className="h1">기록</h1>
          <p className="muted small">
            {state.maintenance ? '유지 모드 · 한 달에 한 번 확인해요' : `스테이지 ${(state.stage?.index ?? 0) + 1} · ${progress}%`}
          </p>
        </div>
      </div>

      <section className="card">
        <div className="card-head">
          <h2>오늘 체중</h2>
          <span className="muted tiny">{latest != null ? `최근 ${latest}kg · ${formatRelative(state.weights[state.weights.length - 1]?.day ?? '', dayOf(nowMs(state)))}` : ''}</span>
        </div>
        <WeightStepper value={kg} step={step} onChange={setKg} testId="weight-input" big />
        <div className="btn-row">
          <button type="button" className="btn" onClick={save} data-testid="weight-save">
            기록 저장
          </button>
          <button
            type="button"
            className="btn primary"
            disabled={!open}
            onClick={() => setGateOpen(true)}
            data-testid="open-gate"
          >
            {open ? '체중 관문 열기' : `관문까지 ${Math.max(0, daysLeft)}일`}
          </button>
        </div>
        <p className="note small">
          체중은 언제든 기록할 수 있어요. 관문 판정만 마지막 관문에서 7일이 지나면 열려요.
          {state.maintenance ? ' 유지 모드에서는 한 달에 한 번이면 충분해요.' : ''}
        </p>
      </section>

      <section className="card">
        <div className="card-head">
          <h2>체중 추이</h2>
          <span className="muted tiny">최근 30회</span>
        </div>
        <WeightChart entries={state.weights} target={pet.targetWeight} step={step} />
      </section>

      <section className="card">
        <div className="card-head">
          <h2>관문 기록</h2>
          <span className="muted tiny">{state.gates.length}번 지나갔어요</span>
        </div>
        {state.gates.length === 0 ? (
          <p className="muted small">아직 관문을 지나지 않았어요. 체중을 7일 간격으로 재면 첫 관문이 열려요.</p>
        ) : (
          <ul className="gate-list">
            {[...state.gates].reverse().map((g) => (
              <li key={g.id}>
                <span className={`badge ${g.kind}`}>{KIND_LABEL[g.kind]}</span>
                <span className="gate-kg">
                  {g.fromWeight}kg → {g.weight}kg
                </span>
                <span className="muted tiny">
                  {g.day.slice(5).replace('-', '/')} · 🥣 +{g.bowls}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="card">
        <div className="card-head">
          <h2>연속 기록</h2>
          <span className="muted tiny">주 1회 보호권</span>
        </div>
        <div className="calc-grid">
          <div>
            <span className="muted tiny">지금</span>
            <strong>🔥 {state.streak.current}일</strong>
          </div>
          <div>
            <span className="muted tiny">최고</span>
            <strong>{state.streak.best}일</strong>
          </div>
          <div>
            <span className="muted tiny">다음 보상</span>
            <strong>{state.streak.current < 3 ? '3일 🥣+15' : state.streak.current < 7 ? '7일 🥣+40' : '완료'}</strong>
          </div>
          <div>
            <span className="muted tiny">기록한 날</span>
            <strong>{state.weights.length}일</strong>
          </div>
        </div>
        <p className="note small">하루 놓쳐도 주 1회는 자동으로 보호돼요. 처음부터 다시 시작하지 않아요.</p>
      </section>

      <section className="card soft">
        <button type="button" className="tools-toggle" onClick={() => setToolsOpen((v) => !v)} data-testid="toggle-tools">
          🧪 테스트 도구 {toolsOpen ? '접기' : '열기'}
        </button>
        {toolsOpen ? (
          <div className="col gap">
            <p className="muted tiny">
              체중 관문 3갈래를 바로 확인하려고 날짜를 미는 시험용 버튼이에요. 실제 플레이에서는 쓰지 않아요. (오늘:{' '}
              {dayOf(nowMs(state))})
            </p>
            <div className="btn-row">
              <button type="button" className="btn tiny" onClick={() => dispatch({ type: 'advanceDays', days: 1 })}>
                +1일
              </button>
              <button type="button" className="btn tiny" onClick={() => dispatch({ type: 'advanceDays', days: 7 })} data-testid="advance-7">
                +7일
              </button>
              <button
                type="button"
                className="btn tiny ghost"
                onClick={() => dispatch({ type: 'setMeta', reduceMotion: !state.meta.reduceMotion })}
              >
                애니메이션 {state.meta.reduceMotion ? '켜기' : '줄이기'}
              </button>
            </div>
            <button
              type="button"
              className="btn tiny danger"
              onClick={() => {
                if (window.confirm('모든 기록을 지우고 처음부터 시작할까요? 되돌릴 수 없어요.')) {
                  dispatch({ type: 'reset' })
                  setKg(0)
                }
              }}
              data-testid="reset-game"
            >
              처음부터 (모두 지우기)
            </button>
          </div>
        ) : null}
      </section>

      <GateModal open={gateOpen} onClose={() => setGateOpen(false)} />
    </div>
  )
}
