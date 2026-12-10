import '../test/canvas-stub'
import { Toast } from '@base-ui/react/toast'
import { act, render, renderHook, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Rect } from 'fabric'
import type { ReactNode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { FigureCanvas } from '../editor/FigureCanvas'
import { PropertiesPanel } from './PropertiesPanel'
import { useSlides } from './useSlides'

const big = { width: 600, height: 400 }
const small = { width: 300, height: 200 }

let figure: FigureCanvas | undefined
afterEach(async () => {
  await figure?.dispose()
  figure = undefined
  document.body.replaceChildren()
})

const widthOf = (canvas: string | undefined) => (JSON.parse(canvas ?? '{}') as { objects: { width: number; scaleX: number }[] }).objects.map((object) => Math.round(object.width * object.scaleX))

describe('a page size change across slides', () => {
  it('Undo and Redo on one slide take the page and every other slide with them', async () => {
    const one = new FigureCanvas(document.createElement('canvas'), big)
    one.canvas.add(new Rect({ left: 100, top: 100, width: 200, height: 100, strokeWidth: 0 }))
    const saved = one.serialize()
    await one.dispose()

    const element = document.createElement('canvas')
    document.body.append(element)
    const shown = new FigureCanvas(element, big, saved)
    figure = shown
    await waitFor(() => expect(shown.loading).toBe(false))
    const initial = [
      { id: 'a', canvas: saved },
      { id: 'b', canvas: saved },
    ]
    const { result } = renderHook(() => useSlides(initial, shown), { wrapper: ({ children }: { children: ReactNode }) => <Toast.Provider>{children}</Toast.Provider> })
    shown.onPageStep = (step, direction) => void result.current.followPageStep(step, direction)
    const other = () => widthOf(result.current.slides[1]?.canvas)

    await act(() => result.current.resizePage(small))
    expect(other()).toEqual([100])

    act(() => shown.undo())
    await waitFor(() => expect(other()).toEqual([200]))
    expect(shown.page).toEqual(big)

    act(() => shown.redo())
    await waitFor(() => expect(other()).toEqual([100]))
    expect(shown.page).toEqual(small)
  })
})

describe('the page fields in the right panel', () => {
  it('resize the page with what is typed, within the allowed sizes (bug: they ignored typing)', async () => {
    const onPageSize = vi.fn()
    const user = userEvent.setup()
    render(<PropertiesPanel selection={null} onShowHome={vi.fn()} pageMm={{ width: 174, height: 120 }} onPageSize={onPageSize} gridMm={5} snapToGrid={false} onSnapToGrid={vi.fn()} onChange={vi.fn()} onResize={vi.fn()} />)
    const width = screen.getByRole('textbox', { name: 'Page width' })
    await user.clear(width)
    await user.type(width, '100{Enter}')
    expect(onPageSize).toHaveBeenLastCalledWith({ width: 100, height: 120 })
    const height = screen.getByRole('textbox', { name: 'Page height' })
    await user.clear(height)
    await user.type(height, '5000{Enter}')
    expect(onPageSize).toHaveBeenLastCalledWith({ width: 174, height: 1000 })
  })
})
