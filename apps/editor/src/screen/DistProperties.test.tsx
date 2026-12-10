// @vitest-environment jsdom
import { TooltipProvider } from '@biofigure-lab/ui/components/tooltip/Tooltip'
import { fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { describe, expect, it } from 'vitest'

import { histogramBins } from '../editor/chart-dist-plots'
import { createChart, type ChartData } from '../editor/chart-model'
import { DistKindRows } from './DistProperties'

const start = (): ChartData => ({ ...createChart('histogram', 'sd', { width: 360, height: 260 }, ''), groups: [{ name: 'A', values: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] }] })

/** The rows with a chart that applies every change, as the editor does. */
function Harness({ onChart }: { onChart: (chart: ChartData) => void }) {
  const [chart, setChart] = useState(start)
  onChart(chart)
  return (
    <TooltipProvider>
      <DistKindRows chart={chart} onChange={(patch) => setChart((c) => ({ ...c, ...patch }))} />
    </TooltipProvider>
  )
}

function setup() {
  let latest = start()
  render(<Harness onChart={(c) => (latest = c)} />)
  fireEvent.click(screen.getByRole('radio', { name: 'Custom' }))
  const field = () => screen.getByRole<HTMLInputElement>('textbox', { name: 'Width of each bin' })
  const type = (text: string) => {
    fireEvent.focus(field())
    fireEvent.change(field(), { target: { value: text } })
    fireEvent.blur(field())
  }
  return { chart: () => latest, field, type }
}

describe('the histogram’s custom bin width (BIO-275)', () => {
  it('puts the width the chart really uses back after a refused value, and says why', () => {
    const { chart, field, type } = setup()
    type('2')
    expect(histogramBins(chart()).width).toBe(2)
    type('0')
    expect(field().value).toBe('2')
    expect(histogramBins(chart()).width).toBe(2)
    expect(screen.getByText('The width must be a number above 0')).toBeInTheDocument()
  })

  it('shows the capped width, with a hint, when a width would need too many bins', () => {
    const { chart, field, type } = setup()
    type('0.0001')
    expect(field().value).toBe('0.045')
    expect(histogramBins(chart()).width).toBeCloseTo(0.045, 9)
    expect(screen.getByText('Widths below 0.045 would need more than 200 bins')).toBeInTheDocument()
    // The same value again: the field still goes back to what the chart uses.
    type('0.0001')
    expect(field().value).toBe('0.045')
  })

  it('remembers the last typed width when switching to Auto and back', () => {
    const { chart, field, type } = setup()
    type('3')
    fireEvent.click(screen.getByRole('radio', { name: 'Auto' }))
    expect(chart().dist?.binWidth).toBeNull()
    fireEvent.click(screen.getByRole('radio', { name: 'Custom' }))
    expect(histogramBins(chart()).width).toBe(3)
    expect(field().value).toBe('3')
  })
})
