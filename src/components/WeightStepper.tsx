import { useEffect, useState } from 'react'

export function kgText(v: number, step: number): string {
  const fixed = v.toFixed(step < 0.1 ? 2 : 1)
  return step < 0.1 ? fixed.replace(/0$/, '') : fixed
}

export function WeightStepper({
  value,
  step,
  onChange,
  testId,
  big = false,
}: {
  value: number
  step: number
  onChange: (v: number) => void
  testId?: string
  big?: boolean
}) {
  const [text, setText] = useState(kgText(value, step))

  useEffect(() => {
    setText(kgText(value, step))
  }, [value, step])

  const bump = (dir: 1 | -1) => {
    onChange(Math.max(0.05, Math.round((value + dir * step) * 100) / 100))
  }

  return (
    <div className={`weight-input ${big ? 'big' : ''}`}>
      <button type="button" aria-label="줄이기" onClick={() => bump(-1)}>
        −
      </button>
      <input
        data-testid={testId}
        inputMode="decimal"
        value={text}
        onChange={(e) => {
          const raw = e.target.value.replace(',', '.')
          setText(raw)
          const v = Number(raw)
          if (!Number.isNaN(v) && v > 0) onChange(Math.round(v * 100) / 100)
        }}
        onBlur={() => setText(kgText(value, step))}
      />
      <span className="unit">kg</span>
      <button type="button" aria-label="늘리기" onClick={() => bump(1)}>
        +
      </button>
    </div>
  )
}
