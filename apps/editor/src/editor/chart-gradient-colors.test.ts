import { MATPLOTLIB_MAPS, TAB10 } from '@biofigure-lab/ui/lib/matplotlib-colors'
import { describe, expect, it } from 'vitest'

import { addSubgroup, groupedStart } from './chart-grouped'
import { addGroup, createChart, groupColor, removeGroup, sampleGradient } from './chart-model'

const viridis = (chart = createChart('bar', 'sd')) => ({ ...chart, colors: sampleGradient(MATPLOTLIB_MAPS.viridis, chart.groups.length), colorGradient: [...MATPLOTLIB_MAPS.viridis] })

describe('a picked color set when groups are added', () => {
  it('a new group takes the next tab10 color, not the first again', () => {
    const chart = { ...createChart('bar', 'sd'), colors: [...TAB10] }
    const next = addGroup(addGroup(chart))
    expect([0, 1, 2, 3, 4].map((i) => groupColor(next, i))).toEqual(TAB10.slice(0, 5))
  })

  it('a gradient is spread again over the new number of groups', () => {
    const chart = viridis()
    expect(chart.groups).toHaveLength(3)
    const next = addGroup(chart)
    expect(next.colors).toEqual(sampleGradient(MATPLOTLIB_MAPS.viridis, 4))
    expect(new Set(next.colors).size).toBe(4)
    expect(removeGroup(next, 3).colors).toEqual(sampleGradient(MATPLOTLIB_MAPS.viridis, 3))
  })

  it('grouped bars spread it over their sub-groups', () => {
    const grouped = { ...createChart('bar-grouped', 'sd'), ...groupedStart() }
    const chart = { ...grouped, colors: sampleGradient(MATPLOTLIB_MAPS.viridis, 2), colorGradient: [...MATPLOTLIB_MAPS.viridis] }
    expect(addSubgroup(chart).colors).toEqual(sampleGradient(MATPLOTLIB_MAPS.viridis, 3))
  })

  it('leaves colors the owner changed by hand alone', () => {
    const chart = viridis()
    const edited = { ...chart, colors: ['#ff0000', ...chart.colors.slice(1)] }
    expect(addGroup(edited).colors).toEqual(edited.colors)
  })
})
