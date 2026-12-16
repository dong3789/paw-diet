import { useState } from 'react'
import { WeightStepper } from '../components/WeightStepper'
import { SPECIES, TAG_ORDER, TAGS } from '../game/config'
import { feedingPlan } from '../game/logic'
import { useGame } from '../game/store'
import type { Pet, Species, TagId } from '../game/types'

const EXAMPLES: Record<Species, { name: string; start: number; target: number }> = {
  dog: { name: '몽이', start: 27, target: 24 },
  cat: { name: '나비', start: 5.2, target: 4.6 },
}

export function Onboarding() {
  const { state, dispatch } = useGame()
  const [step, setStep] = useState(0)
  const [species, setSpecies] = useState<Species>('dog')
  const [name, setName] = useState('')
  const [start, setStart] = useState(0)
  const [target, setTarget] = useState(0)
  const [meals, setMeals] = useState(2)
  const [kcal, setKcal] = useState('')
  const [tags, setTags] = useState<TagId[]>([])
  const [familyText, setFamilyText] = useState('')

  const cfg = SPECIES[species]
  const stepSize = cfg.weightStep
  const family = familyText
    .split(/[,，\s]+/)
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 4)

  const validWeights = start > 0 && target > 0 && target < start
  const canNext = step === 0 ? name.trim().length > 0 : step === 1 ? validWeights : true

  const fillExample = () => {
    const ex = EXAMPLES[species]
    setName(ex.name)
    setStart(ex.start)
    setTarget(ex.target)
    setMeals(species === 'cat' ? 3 : 2)
    setKcal(species === 'cat' ? '3800' : '3600')
  }

  const submit = () => {
    const pet: Pet = {
      species,
      name: name.trim(),
      startWeight: Math.round(start * 100) / 100,
      targetWeight: Math.round(target * 100) / 100,
      mealsPerDay: meals,
      foodKcalPerKg: kcal ? Number(kcal) : null,
      tags,
      family,
    }
    dispatch({ type: 'onboard', pet })
  }

  const preview = validWeights
    ? feedingPlan({
        ...state,
        pet: {
          species,
          name,
          startWeight: start,
          targetWeight: target,
          mealsPerDay: meals,
          foodKcalPerKg: kcal ? Number(kcal) : null,
          tags,
          family,
        },
      })
    : null

  return (
    <div className="onboard">
      <div className="onboard-head">
        <div className="logo">
          <span aria-hidden="true">🐾</span> 댕냥이어트
        </div>
        <p className="muted small">강아지·고양이 다이어트를 마을 꾸미기 게임으로</p>
        <div className="dots" aria-hidden="true">
          {[0, 1, 2].map((i) => (
            <span key={i} className={`dot ${i <= step ? 'dot-on' : ''}`} />
          ))}
        </div>
      </div>

      {step === 0 && (
        <section className="card">
          <h2>누구의 다이어트를 도와드릴까요?</h2>
          <div className="species-row">
            {(['dog', 'cat'] as Species[]).map((s) => (
              <button
                key={s}
                type="button"
                className={`species-card ${species === s ? 'species-on' : ''}`}
                onClick={() => setSpecies(s)}
                data-testid={`species-${s}`}
                aria-pressed={species === s}
              >
                <span className="species-emoji" aria-hidden="true">
                  {SPECIES[s].emoji}
                </span>
                <span className="species-label">{SPECIES[s].label}</span>
                <span className="species-sub">
                  {s === 'dog' ? '주 2% 천천히' : '주 0.5~1%, 더 천천히'}
                </span>
              </button>
            ))}
          </div>
          <label className="field">
            <span>이름</span>
            <input
              data-testid="pet-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={species === 'dog' ? '예: 몽이' : '예: 나비'}
              maxLength={12}
            />
          </label>
          <button type="button" className="btn ghost wide" onClick={fillExample} data-testid="fill-example">
            예시로 채워 보기 ({cfg.onboardingHint})
          </button>
        </section>
      )}

      {step === 1 && (
        <section className="card">
          <h2>지금 체중과 목표 체중</h2>
          <div className="weight-field">
            <span className="field-label">현재 체중</span>
            <WeightStepper value={start} step={stepSize} onChange={setStart} testId="start-weight" />
          </div>
          <div className="weight-field">
            <span className="field-label">목표 체중</span>
            <WeightStepper value={target} step={stepSize} onChange={setTarget} testId="target-weight" />
          </div>
          {!validWeights && (start > 0 || target > 0) ? <p className="warn small">목표 체중은 현재 체중보다 낮아야 해요.</p> : null}
          <p className="note">
            목표 체중을 모르면 여기서 임의로 정하지 말고 수의사 상담을 먼저 받아 주세요. 임신·수유·성장기·질병 치료
            중이라면 일반 감량 계산을 쓰지 않아요.
          </p>

          <div className="row-2">
            <label className="field">
              <span>하루 식사 횟수</span>
              <select value={meals} onChange={(e) => setMeals(Number(e.target.value))} data-testid="meals">
                {[1, 2, 3, 4].map((n) => (
                  <option key={n} value={n}>
                    {n}끼
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>사료 열량 (선택)</span>
              <input
                data-testid="kcal"
                inputMode="numeric"
                value={kcal}
                placeholder="kcal/kg"
                onChange={(e) => setKcal(e.target.value.replace(/[^\d]/g, ''))}
              />
            </label>
          </div>

          {preview ? (
            <div className="preview">
              <div>
                <span className="muted small">하루 목표</span>
                <strong>{preview.dailyKcal}kcal</strong>
              </div>
              <div>
                <span className="muted small">한 끼</span>
                <strong>{preview.gramsPerMeal ? `${preview.gramsPerMeal}g` : '열량 입력 시'}</strong>
              </div>
              <div>
                <span className="muted small">간식 예산</span>
                <strong>{preview.snackKcal}kcal</strong>
              </div>
            </div>
          ) : null}
          {species === 'cat' ? <p className="note cat-note">🐱 {cfg.safety}</p> : null}
        </section>
      )}

      {step === 2 && (
        <section className="card">
          <h2>알아 두면 좋은 것 (선택)</h2>
          <p className="muted small">질환·체질이 있다면 골라 주세요. 간식·식단 팁에 주의 문구가 함께 나와요.</p>
          <div className="chip-wrap">
            {TAG_ORDER.map((t) => (
              <button
                key={t}
                type="button"
                className={`chip ${tags.includes(t) ? 'chip-on' : ''}`}
                onClick={() => setTags((prev) => (prev.includes(t) ? prev.filter((p) => p !== t) : [...prev, t]))}
              >
                {TAGS[t].emoji} {TAGS[t].label}
              </button>
            ))}
          </div>

          <label className="field">
            <span>밥을 주는 가족 이름 (쉼표로 구분)</span>
            <input
              data-testid="family"
              value={familyText}
              onChange={(e) => setFamilyText(e.target.value)}
              placeholder="예: 나, 엄마, 아빠"
            />
          </label>
          <p className="note">가족 중 중복 급여를 막는 데 써요. 이름은 이 기기에만 저장돼요.</p>

          <div className="summary">
            <div>
              <span className="muted small">대상</span>
              <strong>
                {cfg.emoji} {name || '이름 없음'} ({cfg.label})
              </strong>
            </div>
            <div>
              <span className="muted small">목표</span>
              <strong>
                {start}kg → {target}kg
              </strong>
            </div>
          </div>
          <p className="gift">🎁 시작 선물 밥그릇 50개</p>
          <p className="note small">
            수의사 진단을 대신하지 않아요. 감량 계획은 언제나 수의사와 정한 값이 우선이에요.
          </p>
        </section>
      )}

      <div className="btn-row fixed-row">
        {step > 0 ? (
          <button type="button" className="btn ghost" onClick={() => setStep(step - 1)}>
            이전
          </button>
        ) : null}
        {step < 2 ? (
          <button type="button" className="btn primary" disabled={!canNext} onClick={() => setStep(step + 1)} data-testid="onboard-next">
            다음
          </button>
        ) : (
          <button type="button" className="btn primary" onClick={submit} data-testid="onboard-submit">
            시작하기
          </button>
        )}
      </div>
    </div>
  )
}
