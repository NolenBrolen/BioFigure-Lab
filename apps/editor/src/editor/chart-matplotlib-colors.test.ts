import { MATPLOTLIB_MAPS, TAB10, TAB20 } from '@biofigure-lab/ui/lib/matplotlib-colors'
import { describe, expect, it } from 'vitest'

import { colorScale } from './chart-color-scale'
import { createChart, drawChart, groupColor } from './chart-model'

describe('matplotlib colors (BIO-221)', () => {
  it('keeps matplotlib’s own values: tab10 is C0 to C9, tab20 pairs each with a lighter one', () => {
    expect(TAB10).toHaveLength(10)
    expect(TAB10[0]).toBe('#1f77b4')
    expect(TAB10[9]).toBe('#17becf')
    expect(TAB20).toHaveLength(20)
    expect(TAB20.filter((_, i) => i % 2 === 0)).toEqual(TAB10)
  })

  it('a heat map uses a matplotlib continuous map from its low end to its high end', () => {
    for (const id of ['viridis', 'cividis', 'plasma', 'inferno', 'magma'] as const) {
      const scale = colorScale({ scale: id, min: 0, max: 10 }, [])
      expect(scale.color(0), id).toBe(MATPLOTLIB_MAPS[id][0])
      expect(scale.color(10), id).toBe(MATPLOTLIB_MAPS[id][10])
    }
    expect(colorScale({ scale: 'plasma', min: 0, max: 10 }, []).color(0)).toBe('#0d0887')
  })

  it('a chart with tab10 groups draws and keeps them in the legend and after saving', () => {
    const chart = { ...createChart('bar', 'sd'), colors: [...TAB10] }
    const saved = JSON.parse(JSON.stringify(chart)) as typeof chart
    expect(groupColor(saved, 2)).toBe(TAB10[2])
    const drawn = drawChart(saved)
    const fills = drawn.rects.map((r) => r.fill.toLowerCase())
    for (let i = 0; i < saved.groups.length; i++) expect(fills).toContain(TAB10[i])
  })
})
