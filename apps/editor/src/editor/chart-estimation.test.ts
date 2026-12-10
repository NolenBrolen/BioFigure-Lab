import { describe, expect, it } from 'vitest'

import { createChart, drawChart } from './chart-model'
import { estimationNote, meanDifference, rounded } from './chart-estimation'

const mean = (values: number[]) => values.reduce((a, b) => a + b, 0) / values.length

describe('estimation plot', () => {
  const control = [131, 135, 142, 150, 138, 144, 129, 147]
  const drug = [125, 130, 128, 141, 122, 133, 136]

  it('two groups: the side axis has its zero level with the control mean, and the difference dot level with the drug mean', () => {
    const chart = { ...createChart('estimation', 'sd'), title: '', groups: [{ name: 'Control', values: control }, { name: 'Drug', values: drug }] }
    const d = drawChart(chart)
    const zero = d.texts.find((t) => t.role.kind === 'tick' && t.text === '0' && t.anchor === 'start')!
    const big = d.dots.reduce((a, b) => (b.r > a.r ? b : a))
    // Thin guide lines run across from each mean to the side axis.
    const guides = d.lines.filter((l) => l.width === 0.75 && l.y1 === l.y2).map((l) => l.y1)
    expect(guides).toHaveLength(2)
    const [controlY, drugY] = guides as [number, number]
    expect(zero.y - zero.size * 0.35).toBeCloseTo(controlY, 6)
    expect(big.y).toBeCloseTo(drugY, 6)
    expect(meanDifference(control, drug)!.difference).toBeCloseTo(mean(drug) - mean(control), 9)
  })

  it('one group: no side axis, and a line under the chart saying a second group is needed (BIO-275)', () => {
    const chart = { ...createChart('estimation', 'sd'), title: '', groups: [{ name: 'A', values: [1, 2, 2, 3, 3, 3, 4, 4, 5] }] }
    const d = drawChart(chart)
    expect(d.texts.filter((t) => t.role.kind === 'tick' && t.anchor === 'start')).toHaveLength(0)
    expect(d.texts.some((t) => t.text === 'Mean difference')).toBe(false)
    expect(estimationNote(chart)).toBe('Needs at least two groups')
    expect(d.texts.filter((t) => t.role.kind === 'stats').map((t) => t.text).join(' ')).toContain('Needs at least two groups')
  })

  it('two groups with one value in a group: the note names that group', () => {
    const chart = { ...createChart('estimation', 'sd'), groups: [{ name: 'Control', values: [1, 2, 3] }, { name: 'Drug', values: [7] }] }
    const note = estimationNote(chart)!
    expect(note).toContain('Drug needs at least 2 values')
    expect(note).not.toContain('): needs')
  })

  it('an interval bound near zero never reads "−0" (BIO-275)', () => {
    expect(rounded(-0.3, 800)).toBe('−0.3')
    expect(rounded(0.3, 800)).toBe('0.3')
    expect(rounded(-0.0004, 800)).toBe('−0.0004')
    expect(rounded(0, 800)).toBe('0')
    expect(rounded(-798.4, 800)).toBe('−798')
    expect(rounded(-0, 800)).toBe('0')
  })

  it('three or more groups: one difference under each group but the first, and a note naming each', () => {
    const groups = [{ name: 'Control', values: control }, { name: 'Drug', values: drug }, { name: 'Diet', values: control.map((v) => v - 5) }, { name: 'Both', values: [140] }]
    const d = drawChart({ ...createChart('estimation', 'sd'), groups })
    expect(d.polygons).toHaveLength(2) // Both has one value: no bootstrap
    const note = d.texts.filter((t) => t.role.kind === 'stats').map((t) => t.text).join(' ')
    expect(note).toContain('Drug')
    expect(note).toContain('needs at least 2 values')
  })
})
