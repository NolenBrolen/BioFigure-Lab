import { TooltipProvider } from '@biofigure-lab/ui/components/tooltip/Tooltip'
import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import type { SelectionInfo } from '../editor/FigureCanvas'
import { PictureProperties, type PicturePropertiesProps } from './PictureProperties'

const selection = (picture: Partial<NonNullable<SelectionInfo['picture']>> = {}, extra: Partial<SelectionInfo> = {}): SelectionInfo =>
  ({
    kind: 'picture',
    name: 'western_blot_p53.jpg',
    count: 1,
    locked: false,
    opacity: 1,
    cornerRadius: 4,
    width: 221,
    height: 147,
    picture: { uploadId: 'abc', uploadType: 'jpeg', naturalWidth: 1800, naturalHeight: 1200, cropped: false, missing: false, maxCorner: 70, ...picture },
    ...extra,
  }) as unknown as SelectionInfo

function show(selected: SelectionInfo, over: Partial<PicturePropertiesProps> = {}) {
  const props: PicturePropertiesProps = { selection: selected, onBack: vi.fn(), onCrop: vi.fn(), onReplace: vi.fn(), onResetCrop: vi.fn(), onCorners: vi.fn(), onOpacity: vi.fn(), onResize: vi.fn(), ...over }
  render(
    <TooltipProvider>
      <PictureProperties {...props} />
    </TooltipProvider>,
  )
  return props
}

describe('a selected picture’s properties (BIO-28)', () => {
  it('has Crop and Replace, and Reset crop only while the picture is cropped', () => {
    const { unmount } = render(
      <TooltipProvider>
        <PictureProperties selection={selection()} onBack={vi.fn()} onCrop={vi.fn()} onReplace={vi.fn()} onResetCrop={vi.fn()} onCorners={vi.fn()} onOpacity={vi.fn()} onResize={vi.fn()} />
      </TooltipProvider>,
    )
    expect(screen.getByRole('button', { name: 'Crop' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Replace' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Reset crop' })).not.toBeInTheDocument()
    unmount()
    show(selection({ cropped: true }))
    expect(screen.getByRole('button', { name: 'Reset crop' })).toBeInTheDocument()
  })

  it('asks for crop mode, a new file and a reset when the tiles are pressed', () => {
    const props = show(selection({ cropped: true }))
    fireEvent.click(screen.getByRole('button', { name: 'Crop' }))
    fireEvent.click(screen.getByRole('button', { name: 'Replace' }))
    fireEvent.click(screen.getByRole('button', { name: 'Reset crop' }))
    expect(props.onCrop).toHaveBeenCalledOnce()
    expect(props.onReplace).toHaveBeenCalledOnce()
    expect(props.onResetCrop).toHaveBeenCalledOnce()
  })

  it('lists Corners above Opacity, then Size in millimeters', () => {
    show(selection())
    const labels = [...document.querySelectorAll('[data-prop-label]')].map((label) => label.textContent)
    expect(labels).toEqual(['Corners', 'Opacity', 'Size (mm)'])
  })

  it('changes the corners and the opacity with the sliders (opacity as a share of 1)', () => {
    const props = show(selection())
    const corners = screen.getByRole('slider', { name: 'Corners' })
    fireEvent.change(corners, { target: { value: '12' } })
    expect(props.onCorners).toHaveBeenLastCalledWith(12)
    fireEvent.change(screen.getByRole('slider', { name: 'Opacity' }), { target: { value: '40' } })
    expect(props.onOpacity).toHaveBeenLastCalledWith(0.4)
  })

  it('goes back to the uploads from the header, and shows the picture’s name', () => {
    const props = show(selection())
    expect(screen.getByText('western_blot_p53.jpg')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Back to uploads' }))
    expect(props.onBack).toHaveBeenCalledOnce()
  })

  it('says when the picture is not on this device, and leaves Crop off', () => {
    show(selection({ missing: true }))
    expect(screen.getByText(/isn’t on this device/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Crop' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Replace' })).toBeEnabled()
  })
})
