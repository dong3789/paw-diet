import { SPECIES } from '../game/config'
import { energyLabel, energyState, latestWeight, stageProgress } from '../game/logic'
import { useGame } from '../game/store'

export function Header() {
  const { state } = useGame()
  if (!state.pet) return null
  const cfg = SPECIES[state.pet.species]
  const { energy, nextInMs } = energyState(state)
  const kg = latestWeight(state)
  const progress = stageProgress(state.stage, kg)
  const stageNo = (state.stage?.index ?? 0) + 1

  return (
    <header className="header">
      <div className="header-row">
        <div className="stat" title="마을 꾸미기에 쓰는 밥그릇">
          <span className="stat-ico">🥣</span>
          <span className="stat-value" data-testid="bowls">
            {state.bowls}
          </span>
        </div>
        <div className="stat" title="merge 생산에 쓰는 에너지. 돈으로 살 수 없어요.">
          <span className="stat-ico">⚡</span>
          <span className="stat-value" data-testid="energy">
            {energy}
          </span>
          <span className="stat-sub">{energy < 100 ? `+1 ${energyLabel(nextInMs)}` : '/100'}</span>
        </div>
        <div className="stage-chip">
          <span>{state.maintenance ? '유지 모드' : `스테이지 ${stageNo}`}</span>
        </div>
      </div>
      <div className="progress-wrap">
        <div className="progress-track" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}>
          <div className="progress-fill" style={{ width: `${progress}%` }} />
        </div>
        <div className="progress-label">
          <span data-testid="progress-label">
            {kg != null ? `${kg.toFixed(cfg.weightStep < 0.1 ? 2 : 1)}kg · ${progress}%` : '—'}
          </span>
          <span className="muted">→ {state.stage?.targetWeight ?? state.pet.targetWeight}kg</span>
        </div>
      </div>
    </header>
  )
}
