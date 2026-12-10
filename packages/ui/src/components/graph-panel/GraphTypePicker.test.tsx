import { screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { setup } from '../../test/render'
import { GRAPH_TYPES, GraphList, GraphTypePicker } from './GraphTypePicker'

describe('GraphTypePicker', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('opens More as a bottom sheet on a phone, not a popup that hangs off the screen (BIO-274)', async () => {
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: true, media: query, addEventListener: () => undefined, removeEventListener: () => undefined }))
    const onChange = vi.fn()
    const { user } = setup(<GraphTypePicker value="bar" onChange={onChange} />)
    await user.click(screen.getByRole('button', { name: 'More graphs' }))
    const sheet = await screen.findByRole('dialog')
    expect(sheet).toHaveClass('bottom-0', 'inset-x-0')
    await user.click(within(sheet).getByRole('tab', { name: 'Box' }))
    await user.click(within(sheet).getByRole('radio', { name: 'Violin' }))
    expect(onChange).toHaveBeenLastCalledWith('violin')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('shows the three common graphs and picks one with a click or arrow keys', async () => {
    const onChange = vi.fn()
    const { user } = setup(<GraphTypePicker value="bar" onChange={onChange} />)
    expect(screen.getAllByRole('radio').map((r) => r.textContent)).toEqual(['Bar', 'Line', 'Scatter'])
    await user.click(screen.getByRole('radio', { name: /Scatter/ }))
    expect(onChange).toHaveBeenLastCalledWith('scatter')
    screen.getByRole('radio', { name: /Bar/ }).focus()
    await user.keyboard('{ArrowRight}')
    expect(onChange).toHaveBeenLastCalledWith('line')
  })

  it('gives a graph picked from More the third place', () => {
    setup(<GraphTypePicker value="violin" onChange={vi.fn()} />)
    expect(screen.getAllByRole('radio').map((r) => r.textContent)).toEqual(['Bar', 'Line', 'Violin'])
    expect(screen.getByRole('radio', { name: /Violin/ })).toBeChecked()
  })

  it('opens every graph under family tabs, picks one and closes', async () => {
    const onChange = vi.fn()
    const { user } = setup(<GraphTypePicker value="bar" onChange={onChange} />)
    await user.click(screen.getByRole('button', { name: 'More graphs' }))
    const popup = await screen.findByRole('dialog')
    await user.click(within(popup).getByRole('tab', { name: 'Box' }))
    expect(within(popup).getAllByRole('radio').map((r) => r.textContent)).toEqual(['Floating bars', 'Box', 'Violin', 'Float, wide', 'Box, wide', 'Violin, wide'])
    await user.click(within(popup).getByRole('radio', { name: 'Violin' }))
    expect(onChange).toHaveBeenLastCalledWith('violin')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('searches every family at once, whichever tab is open', async () => {
    const { user } = setup(<GraphTypePicker value="bar" onChange={vi.fn()} />)
    await user.click(screen.getByRole('button', { name: 'More graphs' }))
    const popup = await screen.findByRole('dialog')
    await user.type(within(popup).getByRole('searchbox', { name: 'Search graphs' }), 'violin')
    expect(within(popup).getAllByRole('radio').map((r) => r.textContent)).toEqual(['Violin + dots', 'Violin', 'Violin, wide'])
    await user.clear(within(popup).getByRole('searchbox', { name: 'Search graphs' }))
    await user.type(within(popup).getByRole('searchbox', { name: 'Search graphs' }), 'zzz')
    expect(within(popup).getByText('No graph matches that search.')).toBeInTheDocument()
  })

  it('ignores spaces and punctuation when matching (bug: "Box+" found nothing)', async () => {
    const { user } = setup(<GraphTypePicker value="bar" onChange={vi.fn()} />)
    await user.click(screen.getByRole('button', { name: 'More graphs' }))
    const popup = await screen.findByRole('dialog')
    const box = within(popup).getByRole('searchbox', { name: 'Search graphs' })
    await user.type(box, 'Box+')
    expect(within(popup).getByRole('radio', { name: 'Box + dots' })).toBeInTheDocument()
    await user.clear(box)
    await user.type(box, 'before after')
    expect(within(popup).getByRole('radio', { name: 'Before-after' })).toBeInTheDocument()
  })

  it('has the rainclouds after Violin + dots and the distributions last in Individual, six in Box, eight in Mean with Grouped bars last, and Stacked bars first in Parts', async () => {
    const { user } = setup(<GraphTypePicker value="bar" onChange={vi.fn()} />)
    await user.click(screen.getByRole('button', { name: 'More graphs' }))
    const popup = await screen.findByRole('dialog')
    await user.click(within(popup).getByRole('tab', { name: 'Individual' }))
    const individual = within(popup).getAllByRole('radio').map((r) => r.textContent)
    expect(individual.slice(5, 8)).toEqual(['Violin + dots', 'Raincloud', 'Raincloud, upright'])
    expect(individual.slice(-3)).toEqual(['Histogram', 'Cumulative distribution', 'Ridgeline'])
    await user.click(within(popup).getByRole('tab', { name: 'Box' }))
    expect(within(popup).getAllByRole('radio')).toHaveLength(6)
    await user.click(within(popup).getByRole('tab', { name: 'Mean' }))
    expect(within(popup).getAllByRole('radio').map((r) => r.textContent)).toEqual(['Bar', 'Point', 'Line', 'Bar, wide', 'Point, wide', 'Slope', 'Bar + line', 'Grouped bars'])
    await user.click(within(popup).getByRole('tab', { name: 'Parts' }))
    expect(within(popup).getAllByRole('radio').map((r) => r.textContent)).toEqual(['Stacked bars', 'Pie', 'Donut', 'Stacked area'])
  })

  it('the full list shows every graph under its family name, and a click picks one', async () => {
    const onPick = vi.fn()
    const { user } = setup(<GraphList onPick={onPick} />)
    expect(screen.getAllByRole('radio')).toHaveLength(GRAPH_TYPES.length)
    expect(screen.getAllByRole('heading').length).toBeGreaterThanOrEqual(3)
    await user.click(within(screen.getByRole('radiogroup', { name: /Mean/ })).getByRole('radio', { name: /Slope/ }))
    expect(onPick).toHaveBeenCalledWith('slope')
  })
})
