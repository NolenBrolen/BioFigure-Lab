import { describe, expect, it } from 'vitest'

import { createChart, drawChart, type ChartData } from './chart-model'
import { agreement, blandAltmanScene, type BlandAltmanSettings } from './chart-bland-altman'

const ba = (first: (number | null)[], second: (number | null)[], settings: Partial<BlandAltmanSettings> = {}): ChartData => {
  const chart = createChart('bland-altman', 'none', { width: 420, height: 300 }, '')
  return { ...chart, groups: [{ name: 'A', values: first }, { name: 'B', values: second }], blandAltman: { ...chart.blandAltman!, ...settings } }
}

describe('Bland–Altman plots', () => {
  it('plots each pair at its mean and difference, with the bias and limits of agreement at ± 1.96 sample SD', () => {
    // Differences 1, 2, 3, 4: bias 2.5, SD √(5/3) = 1.29099 (n − 1).
    const found = agreement([11, 22, 33, 44, null], [10, 20, 30, 40, 50])!
    expect(found.points.map((p) => [p.x, p.y])).toEqual([[10.5, 1], [21, 2], [31.5, 3], [42, 4]])
    expect(found.n).toBe(4)
    expect(found.bias).toBe(2.5)
    expect(found.sd).toBeCloseTo(1.2909944, 6)
    expect(found.upper).toBeCloseTo(2.5 + 1.96 * 1.2909944, 6)
    expect(found.lower).toBeCloseTo(2.5 - 1.96 * 1.2909944, 6)
  })

  it('shows the difference as a percentage of the mean when asked, leaving out a pair whose mean is 0', () => {
    const found = agreement([11, 1, 0], [9, -1, 0], 'percent')!
    expect(found.points.map((p) => p.y)).toEqual([20])
    expect(blandAltmanScene(ba([11, 12], [9, 12], { difference: 'percent' })).across[0]?.label).toBe('Mean 10%')
  })

  it('prints the values beside their lines, the lower one under its line so none overlap, and none when turned off', () => {
    const chart = ba([11, 22, 33, 44], [10, 20, 30, 40])
    const d = drawChart(chart)
    // A label is its name, a space, then its value (not the axis title "Mean of A and B").
    const label = (name: string) => d.texts.find((t) => t.text.startsWith(`${name} `) && /[−\d]/.test(t.text.slice(name.length + 1, name.length + 2)))!
    expect(label('Mean').text).toBe('Mean 2.5')
    expect(label('+1.96 SD').text).toBe('+1.96 SD 5.03')
    expect(label('−1.96 SD').text).toBe('−1.96 SD −0.0303')
    // Over the upper and mean lines, under the lower: the upper label is highest on the page, the lower lowest.
    expect(label('+1.96 SD').y).toBeLessThan(label('Mean').y)
    expect(label('Mean').y).toBeLessThan(label('−1.96 SD').y)
    const dashed = d.lines.filter((l) => l.dash && l.y1 === l.y2)
    const lowerLine = Math.max(...dashed.map((l) => l.y1))
    expect(label('−1.96 SD').y).toBeGreaterThan(lowerLine)
    expect(drawChart(ba([11, 22, 33, 44], [10, 20, 30, 40], { values: false })).texts.some((t) => t.text.includes('SD'))).toBe(false)
  })

  it('draws only the bias for a single pair (no SD to give limits)', () => {
    const scene = blandAltmanScene(ba([5], [4]))
    expect(scene.across).toHaveLength(1)
    expect(scene.across[0]?.value).toBe(1)
  })
})
