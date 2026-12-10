import { ToastProvider, ToastViewport } from '@biofigure-lab/ui/components/toast/Toast'
import { TooltipProvider } from '@biofigure-lab/ui/components/tooltip/Tooltip'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'

import { createChart, type ChartData } from '../editor/chart-model'
import type { FigureCanvas } from '../editor/FigureCanvas'
import { ChartDataDrawer } from './GraphView'

/** The drawer over a stand-in canvas that keeps the chart and notes which changes became undo steps. */
function renderDrawer() {
  const held: { chart: ChartData } = { chart: createChart('bar', 'sd') }
  const saves: boolean[] = []
  const saveChart = vi.fn()
  function Harness() {
    const [chart, setChart] = useState(held.chart)
    const figure = {
      updateChart: (change: (chart: ChartData) => ChartData, save = true) => {
        held.chart = change(held.chart)
        saves.push(save)
        setChart(held.chart)
        return undefined
      },
      saveChart,
      chartId: () => 'chart-1',
    }
    return <ChartDataDrawer figure={figure as unknown as FigureCanvas} chart={chart} onClose={() => undefined} fullScreen={false} onFullScreenChange={() => undefined} />
  }
  render(
    <ToastProvider>
      <TooltipProvider delay={0}>
        <Harness />
      </TooltipProvider>
      <ToastViewport />
    </ToastProvider>,
  )
  return { held, saves, saveChart, user: userEvent.setup() }
}

describe('chart data drawer', () => {
  it('makes typing in a cell one undo step, saved when the cell is left', async () => {
    const { held, saves, saveChart, user } = renderDrawer()
    const cell = screen.getByRole('textbox', { name: 'Control, row 1' })
    await user.clear(cell)
    await user.type(cell, '123')
    expect(held.chart.groups[0]?.values[0]).toBe(123)
    // Every keystroke changed the chart, and none of them became an undo step of its own.
    expect(saves).not.toContain(true)
    expect(saveChart).not.toHaveBeenCalled()
    await user.tab()
    expect(saveChart).toHaveBeenCalledOnce()
  })

  it('removes a row with an Undo that puts it back, keeping edits made since', async () => {
    const { held, user } = renderDrawer()
    await user.click(screen.getByRole('button', { name: 'Remove row 2' }))
    expect(held.chart.groups[0]?.values).toEqual([1, 0.9, 1.1])
    const cell = screen.getByRole('textbox', { name: 'Control, row 1' })
    await user.clear(cell)
    await user.type(cell, '7')
    await user.click(screen.getByRole('button', { name: 'Undo' }))
    expect(held.chart.groups[0]?.values).toEqual([7, 1.2, 0.9, 1.1])
    expect(held.chart.groups[1]?.values).toEqual([2.1, 2.5, 1.8, 2.3])
  })
})
