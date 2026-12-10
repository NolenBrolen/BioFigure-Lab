import { describe, expect, it } from 'vitest'

import { activeBreak, breakProblem, breakScale, orderedBreak, suggestBreak } from './chart-axis-break'
import { createChart, drawChart, type ChartData } from './chart-model'

/** Overexpression about 40× wild type: the case a broken axis is for. */
const overexpression = (kind: ChartData['kind'] = 'bar'): ChartData => ({
  ...createChart(kind, 'sd'),
  groups: [
    { name: 'WT', values: [1, 1.2, 0.8] },
    { name: 'Het', values: [2, 2.4, 1.6] },
    { name: 'OE', values: [40, 42, 38] },
  ],
  axisBreak: { from: 3, to: 35 },
})

describe('broken value axis', () => {
  it('maps values onto two parts with a gap between them, in order and without jumps', () => {
    const scale = breakScale({ min: 0, max: 45 }, { from: 3, to: 35 }, 210, 10)
    // The lower part would get 3/13 of the axis on one scale; it gets at least a third.
    expect(scale.gap.start).toBeCloseTo(200 / 3)
    expect(scale.gap.end).toBeCloseTo(200 / 3 + 10)
    expect(scale.at(0)).toBe(0)
    expect(scale.at(3)).toBeCloseTo(200 / 3)
    expect(scale.at(35)).toBeCloseTo(200 / 3 + 10)
    expect(scale.at(45)).toBeCloseTo(210)
    // A value inside the skipped range sits across the gap in proportion.
    expect(scale.at(19)).toBeCloseTo(200 / 3 + 5)
    const along = [0, 1, 2.9, 3, 10, 34, 35, 40, 45].map(scale.at)
    expect(along).toEqual([...along].sort((a, b) => a - b))
  })

  it('gives each part its own ticks, leaving out any that would run into the one across the gap', () => {
    const scale = breakScale({ min: 0, max: 45 }, { from: 3, to: 35 }, 210, 10, 5, 13)
    const low = scale.ticks.filter((t) => t <= 3)
    const high = scale.ticks.filter((t) => t >= 35)
    expect(low.length).toBeGreaterThanOrEqual(2)
    expect(high.length).toBeGreaterThanOrEqual(2)
    for (let i = 1; i < scale.ticks.length; i++) expect(scale.at(scale.ticks[i]!) - scale.at(scale.ticks[i - 1]!)).toBeGreaterThanOrEqual(13)
  })

  it('is not drawn on a log axis, outside the range or on boxes and violins', () => {
    const axis = { min: 0, max: 45 }
    expect(activeBreak(overexpression(), axis)).toEqual({ from: 3, to: 35 })
    expect(activeBreak({ ...overexpression(), yScale: 'log' }, axis)).toBeUndefined()
    expect(activeBreak({ ...overexpression(), axisBreak: { from: 3, to: 50 } }, axis)).toBeUndefined()
    expect(activeBreak({ ...overexpression(), kind: 'box' }, axis)).toBeUndefined()
  })

  it('cuts a bar reaching across the gap in two and puts the small bars on a readable scale', () => {
    for (const kind of ['bar', 'bar-h'] as const) {
      const broken = drawChart(overexpression(kind))
      const whole = drawChart({ ...overexpression(kind), axisBreak: null })
      // Upright the bars' heights are along y, lying down their widths along x.
      const length = (r: { width: number; height: number }) => (kind === 'bar' ? r.height : r.width)
      expect(whole.rects).toHaveLength(3)
      expect(broken.rects).toHaveLength(4)
      // Wild type's bar is several times longer than without the break.
      expect(length(broken.rects[0]!)).toBeGreaterThan(length(whole.rects[0]!) * 3)
      // Slashes on the axis and through the cut bar: lines that are neither level nor upright.
      expect(broken.lines.filter((l) => l.x1 !== l.x2 && l.y1 !== l.y2).length).toBe(4)
    }
  })

  it('keeps error bars and significance brackets in place', () => {
    const chart = { ...overexpression(), test: 'anova' as const }
    const broken = drawChart(chart)
    // The OE bar's whisker (around 40) is drawn above the gap, at the same place as the top of its bar.
    const oeTop = Math.min(...broken.rects.slice(2).map((r) => r.y))
    const whisker = broken.lines.find((l) => l.x1 === l.x2 && Math.max(l.y1, l.y2) === oeTop)
    expect(whisker).toBeDefined()
    expect(broken.texts.some((t) => t.role.kind === 'stats')).toBe(true)
  })

  it('starts across the widest empty stretch of the values', () => {
    expect(suggestBreak([1, 1.2, 2, 2.4, 38, 40, 42], { min: 0, max: 45 })).toEqual({ from: 6, to: 32 })
    // No clear gap: the middle third of the axis.
    expect(suggestBreak([5, 10, 15, 20, 25], { min: 0, max: 30 })).toEqual({ from: 10, to: 20 })
  })
})

describe('break range checks (BIO-273)', () => {
  const axis = { min: 0, max: 50 }
  it('swaps a from typed above the to, and says what is wrong when they are equal', () => {
    expect(orderedBreak({ from: 30, to: 10 })).toEqual({ from: 10, to: 30 })
    expect(orderedBreak({ from: 3, to: 30 })).toEqual({ from: 3, to: 30 })
    // 20 and 20 can't be swapped into a range: the note names the order, not the axis.
    expect(breakProblem({ ...overexpression(), axisBreak: { from: 20, to: 20 } }, axis)).toBe('order')
    expect(breakProblem({ ...overexpression(), axisBreak: { from: 30, to: 10 } }, axis)).toBe('order')
    expect(breakProblem({ ...overexpression(), axisBreak: { from: 10, to: 60 } }, axis)).toBe('range')
    expect(breakProblem({ ...overexpression(), axisBreak: { from: 10, to: 30 } }, axis)).toBeUndefined()
  })
})
