import { buttonGroup, useControls } from 'leva'

interface Tuning {
  now: number
  choices: number[]
  min?: number
  max?: number
  step?: number
  unit?: string
}

export function useTuning(name: string, cssVar: string, { now, choices, min, max, step = 1, unit = 'px' }: Tuning) {
  const apply = (value: number) => {
    const root = document.documentElement.style
    if (value === now) root.removeProperty(cssVar)
    else root.setProperty(cssVar, `${value}${unit}`)
  }
  const picks: Record<string, () => void> = Object.fromEntries(choices.map((choice) => [`${choice}`, () => set({ [cssVar]: choice })]))
  const [, set] = useControls(name, () => ({
    [cssVar]: { value: now, min: min ?? Math.min(...choices, now) / 2, max: max ?? Math.max(...choices, now) * 2, step, onChange: apply },
    try: buttonGroup(picks),
  }))
}
