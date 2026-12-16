import { useState } from 'react'
import { toast } from '../components/toast'
import { ECON, QUEST_ORDER, QUESTS, SPECIES, TAGS } from '../game/config'
import { dayOf, feedingPlan, gateReadyDay, nowMs } from '../game/logic'
import { useGame } from '../game/store'
import type { QuestId } from '../game/config'

export function Today() {
  const { state, dispatch } = useGame()
  const pet = state.pet!
  const cfg = SPECIES[pet.species]
  const plan = feedingPlan(state)!
  const [snack, setSnack] = useState('')
  const snackLeft = plan.snackKcal - state.today.snackKcal
  const doneCount = QUEST_ORDER.filter((q) => state.today.quests[q]).length
  const members = pet.family.length ? pet.family : ['나']
  const ready = gateReadyDay(state)

  const check = (id: QuestId) => {
    const wasOn = !!state.today.quests[id]
    dispatch({ type: 'questToggle', id })
    if (!wasOn) {
      const box = QUESTS[id].box
      toast(`🥣 +${ECON.questBowls} · ⚡ +${ECON.questEnergy} · ${box === 'any' ? '재료 상자' : '행동 재료'} 2개`)
    }
  }

  const addSnack = (kcal: number) => {
    if (!kcal) return
    dispatch({ type: 'snackAdd', kcal })
    setSnack('')
  }

  return (
    <div className="screen-inner">
      <div className="section-head">
        <div>
          <h1 className="h1">오늘</h1>
          <p className="muted small">
            {pet.name} · {pet.mealsPerDay}끼 · {new Date(nowMs(state)).toLocaleDateString('ko-KR', { month: 'long', day: 'numeric' })}
          </p>
        </div>
        <span className="streak-chip" title="연속 기록">
          🔥 {state.streak.current}일
        </span>
      </div>

      <section className="card">
        <div className="card-head">
          <h2>하루 급여 계산</h2>
          <span className="muted tiny">RER 기준 시작점</span>
        </div>
        <div className="calc-grid">
          <div>
            <span className="muted tiny">하루 목표</span>
            <strong>{plan.dailyKcal}kcal</strong>
          </div>
          <div>
            <span className="muted tiny">하루 사료</span>
            <strong>{plan.gramsPerDay ? `${plan.gramsPerDay}g` : '—'}</strong>
          </div>
          <div>
            <span className="muted tiny">한 끼</span>
            <strong>{plan.gramsPerMeal ? `${plan.gramsPerMeal}g` : '—'}</strong>
          </div>
          <div>
            <span className="muted tiny">간식 예산</span>
            <strong>{plan.snackKcal}kcal</strong>
          </div>
        </div>
        {!plan.gramsPerDay ? (
          <p className="note small">사료 포장지의 kcal/kg을 알려 주시면 사료량(g)까지 계산해 드려요. (온보딩에서 입력)</p>
        ) : null}
        <p className="note small">수의사와 정한 목표가 있으면 그 값을 먼저 따르세요. 이 숫자는 시작점이에요.</p>
        {pet.tags.map((tag) => (
          <p key={tag} className="tag-note">
            {TAGS[tag].emoji} <strong>{TAGS[tag].label}</strong> · {TAGS[tag].notice}
          </p>
        ))}
        {pet.species === 'cat' ? <p className="tag-note">🐱 {cfg.safety}</p> : null}
      </section>

      <section className="card">
        <div className="card-head">
          <h2>간식 지갑</h2>
          <span className={snackLeft < 0 ? 'warn tiny' : 'muted tiny'}>
            남은 {snackLeft}kcal / 예산 {plan.snackKcal}kcal
          </span>
        </div>
        <div className="wallet-track">
          <div
            className={`wallet-fill ${snackLeft < 0 ? 'over' : ''}`}
            style={{ width: `${Math.min(100, Math.round((state.today.snackKcal / Math.max(1, plan.snackKcal)) * 100))}%` }}
          />
        </div>
        <div className="snack-row">
          <input
            data-testid="snack-input"
            inputMode="numeric"
            placeholder="간식 kcal"
            value={snack}
            onChange={(e) => setSnack(e.target.value.replace(/[^\d]/g, ''))}
          />
          <button type="button" className="btn tiny primary" onClick={() => addSnack(Number(snack))} data-testid="snack-add">
            기록
          </button>
        </div>
        <div className="chip-wrap">
          {[20, 40, 60].map((k) => (
            <button key={k} type="button" className="chip" onClick={() => addSnack(k)}>
              +{k}kcal
            </button>
          ))}
        </div>
        {snackLeft < 0 ? (
          <p className="note small">
            오늘 예산을 조금 넘었어요. 내일 사료를 조금 줄이거나 산책을 조금 더 하는 정도면 충분해요. 실수해도 괜찮아요.
          </p>
        ) : null}
        {pet.tags.map((tag) => (
          <p key={tag} className="muted tiny">
            {TAGS[tag].emoji} {TAGS[tag].snackTip}
          </p>
        ))}
      </section>

      <section className="card">
        <div className="card-head">
          <h2>오늘의 퀘스트</h2>
          <span className="muted tiny">
            {doneCount}/5 {state.today.bonus ? '· 완료 보상 받음' : `· 모두 완료 +${ECON.questAllBonus}`}
          </span>
        </div>
        <ul className="quest-list">
          {QUEST_ORDER.map((id) => {
            const q = QUESTS[id]
            const on = !!state.today.quests[id]
            const label = id === 'walk' ? cfg.moveQuest : q.label
            const hint = id === 'walk' ? cfg.moveQuestHint : q.hint
            return (
              <li key={id}>
                <button
                  type="button"
                  className={`quest ${on ? 'quest-on' : ''}`}
                  onClick={() => check(id)}
                  data-testid={`quest-${id}`}
                  aria-pressed={on}
                >
                  <span className="quest-check" aria-hidden="true">
                    {on ? '✓' : ''}
                  </span>
                  <span className="quest-body">
                    <strong>
                      {q.emoji} {label}
                    </strong>
                    <span className="muted tiny">{hint}</span>
                  </span>
                  <span className="quest-reward">🥣+{ECON.questBowls}</span>
                </button>
              </li>
            )
          })}
        </ul>
        <p className="note small">
          자기 신고로 충분해요. 사진 인증은 강제하지 않아요. 연속 {state.streak.current}일 · 최고 {state.streak.best}일
        </p>
      </section>

      <section className="card">
        <div className="card-head">
          <h2>가족 급여 체크</h2>
          <span className="muted tiny">중복 급여 방지</span>
        </div>
        <div className="feed-list">
          {members.map((m) => {
            const value = state.today.feeding[m] ?? null
            return (
              <div className="feed-row" key={m}>
                <span className="feed-name">{m}</span>
                <div className="feed-btns">
                  <button
                    type="button"
                    className={`chip ${value === 'morning' || value === 'both' ? 'chip-on' : ''}`}
                    onClick={() => dispatch({ type: 'feed', member: m, slot: 'morning' })}
                    data-testid={`feed-${m}-morning`}
                  >
                    아침 줬어요
                  </button>
                  <button
                    type="button"
                    className={`chip ${value === 'evening' || value === 'both' ? 'chip-on' : ''}`}
                    onClick={() => dispatch({ type: 'feed', member: m, slot: 'evening' })}
                    data-testid={`feed-${m}-evening`}
                  >
                    저녁 줬어요
                  </button>
                </div>
              </div>
            )
          })}
        </div>
        <p className="note small">
          {Object.values(state.today.feeding).some(Boolean)
            ? '오늘 급여가 기록됐어요. 다른 가족이 또 주지 않게 한 번만 확인해 주세요.'
            : '누가 먼저 줬는지 남겨 두면 "이미 줬어요"를 함께 볼 수 있어요.'}
        </p>
      </section>

      <section className="card soft">
        <div className="card-head">
          <h2>다음 체중 확인</h2>
          <span className="muted tiny">{ready ? `${dayOf(nowMs(state)) >= ready ? '지금 가능' : ready}` : '—'}</span>
        </div>
        <p className="muted small">
          관문 날짜를 놓쳐도 벌칙은 없어요. 기록 탭에서 체중을 재고 관문을 열면 돼요.
        </p>
      </section>
    </div>
  )
}
