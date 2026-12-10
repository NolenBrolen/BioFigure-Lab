import { MATPLOTLIB_MAPS, TAB10 } from '@biofigure-lab/ui/lib/matplotlib-colors'
import { ToastProvider } from '@biofigure-lab/ui/components/toast/Toast'
import { TooltipProvider } from '@biofigure-lab/ui/components/tooltip/Tooltip'
import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { createChart, type ChartData } from '../editor/chart-model'
import { ChartProperties } from './ChartProperties'

function graphSection(kind: 'bar' | 'heatmap') {
  render(
    <ToastProvider>
      <TooltipProvider>
        <ChartProperties chart={createChart(kind, 'sd')} onChange={vi.fn()} onSave={vi.fn()} onShowData={vi.fn()} size={{ width: 300, height: 200 }} opacity={1} onResize={vi.fn()} onOpacity={vi.fn()} />
      </TooltipProvider>
    </ToastProvider>,
  )
  fireEvent.click(screen.getByRole('button', { name: /^Graph/ }))
}

const PLOT_SETTINGS = ['Frame round the plot', 'Grid lines', 'Tick marks', 'Value axis scale']

describe('the Graph section of a chart’s settings', () => {
  it('has Frame, Grid, Ticks and Scale for a bar chart', () => {
    graphSection('bar')
    for (const name of PLOT_SETTINGS) expect(screen.getByLabelText(name), name).toBeInTheDocument()
  })

  it('leaves them out for a heatmap, where they do nothing (BIO-164)', () => {
    graphSection('heatmap')
    for (const name of PLOT_SETTINGS) expect(screen.queryByLabelText(name), name).not.toBeInTheDocument()
  })
})

describe('matplotlib color sets (BIO-221)', () => {
  function colors(kind: 'bar' | 'heatmap') {
    const onChange = vi.fn()
    render(
      <ToastProvider>
        <TooltipProvider>
          <ChartProperties chart={createChart(kind, 'sd')} onChange={onChange} onSave={vi.fn()} onShowData={vi.fn()} size={{ width: 300, height: 200 }} opacity={1} onResize={vi.fn()} onOpacity={vi.fn()} />
        </TooltipProvider>
      </ToastProvider>,
    )
    fireEvent.click(screen.getByRole('button', { name: /^Colors/ }))
    return onChange
  }

  it('choosing tab10 stores the whole set, so a new group gets the next color (not the first again)', () => {
    const onChange = colors('bar')
    fireEvent.click(screen.getByRole('button', { name: 'tab10' }))
    expect(onChange).toHaveBeenLastCalledWith({ colors: [...TAB10], colorGradient: undefined })
  })

  it('choosing Viridis spreads the map over the groups, low end to high end', () => {
    const onChange = colors('bar')
    fireEvent.click(screen.getByRole('button', { name: 'Viridis' }))
    const picked = (onChange.mock.lastCall?.[0] as { colors: string[] }).colors
    expect(picked).toHaveLength(3)
    expect(picked[0]).toBe(MATPLOTLIB_MAPS.viridis[0])
    expect(picked[2]).toBe(MATPLOTLIB_MAPS.viridis[10])
    // The chart keeps the map's stops, to spread it again when a group is added.
    expect((onChange.mock.lastCall?.[0] as { colorGradient: string[] }).colorGradient).toEqual(MATPLOTLIB_MAPS.viridis)
  })

  it('a heat map offers the matplotlib maps in its scale list', () => {
    colors('heatmap')
    for (const name of ['Viridis', 'Cividis', 'Plasma', 'Inferno', 'Magma']) expect(screen.getByRole('radio', { name: new RegExp(name) })).toBeInTheDocument()
  })
})

describe('pie, bar and area settings (BIO-272, BIO-273)', () => {
  function panel(chart: ChartData, section: RegExp) {
    const onChange = vi.fn()
    render(
      <ToastProvider>
        <TooltipProvider>
          <ChartProperties chart={chart} onChange={onChange} onSave={vi.fn()} onShowData={vi.fn()} size={{ width: 300, height: 200 }} opacity={1} onResize={vi.fn()} onOpacity={vi.fn()} />
        </TooltipProvider>
      </ToastProvider>,
    )
    fireEvent.click(screen.getByRole('button', { name: section }))
    return onChange
  }
  const bars = (): ChartData => ({ ...createChart('bar', 'sd'), groups: [{ name: 'Drug A', values: [40, 42, 38, 41] }] })

  it('shows the Log button faded for stacked bars, with the reason, and ignores a click on it', () => {
    const onChange = panel(createChart('bar-stacked', 'none'), /^Graph/)
    const log = screen.getByRole('button', { name: 'Log' })
    expect(log).toHaveAttribute('aria-disabled', 'true')
    expect(log).toHaveAccessibleDescription(/stacked bars/)
    fireEvent.click(log)
    expect(onChange).not.toHaveBeenCalledWith(expect.objectContaining({ yScale: 'log' }))
    // Plain bars still offer it.
    expect(onChange).not.toHaveBeenCalled()
  })

  it('swaps a break’s from and to when from is typed above to', () => {
    const onChange = panel({ ...bars(), axisBreak: { from: 3, to: 30 } }, /^Y\/X-Axis/)
    const from = screen.getByRole('textbox', { name: 'Break from' })
    fireEvent.change(from, { target: { value: '35' } })
    fireEvent.blur(from)
    expect(onChange).toHaveBeenLastCalledWith({ axisBreak: { from: 30, to: 35 } })
  })

  it('shows the break’s numbers as used after a swap, not the number typed', () => {
    // From = To = 30, then 10 typed into To: the chart swaps them (From 10, To 30), so To still reads 30.
    const onChange = panel({ ...bars(), axisBreak: { from: 30, to: 30 } }, /^Y\/X-Axis/)
    const to = screen.getByRole('textbox', { name: 'Break to' })
    fireEvent.change(to, { target: { value: '10' } })
    fireEvent.blur(to)
    expect(onChange).toHaveBeenLastCalledWith({ axisBreak: { from: 10, to: 30 } })
    expect(screen.getByRole('textbox', { name: 'Break to' })).toHaveValue('30')
  })

  it('switching the break off keeps what was typed, and on again brings it back', () => {
    const onChange = panel({ ...bars(), axisBreak: { from: 3, to: 30 } }, /^Y\/X-Axis/)
    fireEvent.click(screen.getByRole('switch', { name: /Skip a range/ }))
    expect(onChange).toHaveBeenLastCalledWith({ axisBreak: null, breakKept: { from: 3, to: 30 } })
  })

  it('switching the break on again uses the typed numbers, not a fresh suggestion', () => {
    const onChange = panel({ ...bars(), axisBreak: null, breakKept: { from: 3, to: 30 } }, /^Y\/X-Axis/)
    fireEvent.click(screen.getByRole('switch', { name: /Skip a range/ }))
    expect(onChange).toHaveBeenLastCalledWith({ axisBreak: { from: 3, to: 30 } })
  })

  it('tells a pie made from grouped bars that its other sub-groups are hidden', () => {
    panel({ ...createChart('bar-stacked', 'none'), kind: 'pie' }, /^Graph/)
    expect(screen.getByText(/other sub-groups are hidden/)).toBeInTheDocument()
  })

  it('tells an XY chart with replicates why Color by and Size by are gone', () => {
    const xy = createChart('xy', 'none')
    panel({ ...xy, xy: { ...xy.xy!, replicates: 2 } }, /^Colors/)
    expect(screen.getByText(/aren't available with replicates/)).toBeInTheDocument()
  })

  it('counts a stacked area’s layers, not its x column, in the closed Colors row', () => {
    const area = createChart('area-stacked', 'none')
    render(
      <ToastProvider>
        <TooltipProvider>
          <ChartProperties chart={area} onChange={vi.fn()} onSave={vi.fn()} onShowData={vi.fn()} size={{ width: 300, height: 200 }} opacity={1} onResize={vi.fn()} onOpacity={vi.fn()} />
        </TooltipProvider>
      </ToastProvider>,
    )
    expect(screen.getByRole('button', { name: /^Colors/ }).querySelectorAll('span.rounded-sm')).toHaveLength(area.groups.length - 1)
  })
})
