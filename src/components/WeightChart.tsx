import type { WeightEntry } from '../game/types'

export function WeightChart({
  entries,
  target,
  step,
}: {
  entries: WeightEntry[]
  target: number
  step: number
}) {
  const points = [...entries].sort((a, b) => (a.day < b.day ? -1 : 1)).slice(-30)
  const W = 320
  const H = 150
  const padX = 26
  const padY = 18

  if (points.length === 0) {
    return <p className="muted center small">체중을 기록하면 그래프가 그려져요.</p>
  }

  const values = points.map((p) => p.kg).concat(target)
  const min = Math.min(...values) - step * 2
  const max = Math.max(...values) + step * 2
  const span = Math.max(max - min, step)
  const xOf = (i: number) => padX + (points.length === 1 ? (W - padX * 2) / 2 : (i * (W - padX * 2)) / (points.length - 1))
  const yOf = (kg: number) => padY + (1 - (kg - min) / span) * (H - padY * 2)
  const line = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${xOf(i).toFixed(1)},${yOf(p.kg).toFixed(1)}`).join(' ')
  const decimals = step < 0.1 ? 2 : 1

  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="체중 추이 그래프">
      {[0, 0.5, 1].map((r) => (
        <line
          key={r}
          x1={padX}
          x2={W - padX}
          y1={padY + r * (H - padY * 2)}
          y2={padY + r * (H - padY * 2)}
          className="chart-grid"
        />
      ))}
      <line x1={padX} x2={W - padX} y1={yOf(target)} y2={yOf(target)} className="chart-target" />
      <text x={W - padX} y={yOf(target) - 4} textAnchor="end" className="chart-target-label">
        목표 {target.toFixed(decimals)}
      </text>
      <path d={line} className="chart-line" />
      {points.map((p, i) => (
        <circle key={p.id} cx={xOf(i)} cy={yOf(p.kg)} r={3.4} className="chart-dot" />
      ))}
      <text x={padX} y={H - 4} className="chart-axis">
        {points[0].day.slice(5).replace('-', '/')}
      </text>
      <text x={W - padX} y={H - 4} textAnchor="end" className="chart-axis">
        {points[points.length - 1].day.slice(5).replace('-', '/')}
      </text>
      <text x={padX - 4} y={yOf(points[points.length - 1].kg) + 4} textAnchor="end" className="chart-axis">
        {points[points.length - 1].kg.toFixed(decimals)}
      </text>
    </svg>
  )
}
