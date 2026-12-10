import { TooltipProvider } from '@biofigure-lab/ui/components/tooltip/Tooltip'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import type { FigureCanvas, SelectionInfo } from '../editor/FigureCanvas'
import { styleSettings } from '../editor/icon-card'
import { libraryIcons } from '../editor/icon-library'
import { IconsView } from './IconsView'

describe('framed icon properties', () => {
  it('opening the Text tab puts the cursor at the end of the caption box', async () => {
    const captionStyle = { font: 'Inter', size: 12, weight: 500, bold: false, italic: false, underline: false, strikethrough: false, color: '#20242a', highlight: '', align: 'center', lineSpacing: 1.16, letterSpacing: 0 }
    const selection = { kind: 'icon', name: 'Antibody', count: 1, width: 100, height: 100, opacity: 1, fill: '#0072b2', frame: { ...styleSettings('tile', '#0072b2'), captionText: 'Antibody', captionStyle } } as unknown as SelectionInfo
    const figure = { usedColors: () => [], setCaption: vi.fn() } as unknown as FigureCanvas
    render(
      <TooltipProvider delay={0}>
        <IconsView figure={figure} icon={selection} open onBack={() => undefined} onAdd={() => undefined} />
      </TooltipProvider>,
    )
    fireEvent.click(screen.getByRole('tab', { name: 'Text' }))
    const box = await screen.findByRole<HTMLTextAreaElement>('textbox', { name: 'Caption text' })
    await waitFor(() => expect(box).toHaveFocus())
    expect(box.selectionStart).toBe('Antibody'.length)
  })
})

describe('coat row', () => {
  const selection = (iconId: string) => ({ kind: 'icon', iconId, name: 'Mouse', count: 1, width: 100, height: 100, opacity: 1, fill: '#000000', frame: null }) as unknown as SelectionInfo
  const show = (iconId: string, figure: FigureCanvas) =>
    render(
      <TooltipProvider delay={0}>
        <IconsView figure={figure} icon={selection(iconId)} open onBack={() => undefined} onAdd={() => undefined} />
      </TooltipProvider>,
    )

  it.runIf(libraryIcons.length > 0)('lets a mouse change its coat in place, and gives an icon with one coat no row', () => {
    const swapIcon = vi.fn()
    const figure = { usedColors: () => [], swapIcon } as unknown as FigureCanvas
    const { unmount } = show('animals/mouse-side-black', figure)
    const group = screen.getByRole('radiogroup', { name: 'Coat' })
    expect(group).toBeInTheDocument()
    fireEvent.click(screen.getByRole('radio', { name: 'White' }))
    expect(swapIcon).toHaveBeenCalledWith('animals/mouse-side-white')
    unmount()
    show('animals/mouse-pup', figure)
    expect(screen.queryByRole('radiogroup', { name: 'Coat' })).toBeNull()
  })
  it.runIf(libraryIcons.length > 0)('puts the Coat row above the Style row', () => {
    const figure = { usedColors: () => [], swapIcon: vi.fn() } as unknown as FigureCanvas
    show('animals/mouse-side-black', figure)
    const coat = screen.getByRole('radiogroup', { name: 'Coat' })
    const style = screen.getByRole('radiogroup', { name: 'Style' })
    expect(coat.compareDocumentPosition(style) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })
})

describe('label text (BIO-159)', () => {
  it.runIf(libraryIcons.length > 0)('takes no more than four lines', () => {
    const setIconText = vi.fn()
    const figure = { usedColors: () => [], setIconText, saveIconText: vi.fn() } as unknown as FigureCanvas
    const selection = { kind: 'icon', name: 'Bottle', count: 1, width: 100, height: 100, opacity: 1, fill: '#000000', frame: null, slot: { text: 'a\nb\nc\nd', shown: true } } as unknown as SelectionInfo
    render(
      <TooltipProvider delay={0}>
        <IconsView figure={figure} icon={selection} open onBack={() => undefined} onAdd={() => undefined} />
      </TooltipProvider>,
    )
    const box = screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'Label text' })
    box.setSelectionRange(box.value.length, box.value.length)
    // Enter on the fourth line is swallowed; pasted lines join the fourth.
    expect(fireEvent.keyDown(box, { key: 'Enter' })).toBe(false)
    fireEvent.change(box, { target: { value: 'a\nb\nc\nd\ne' } })
    expect(box.value).toBe('a\nb\nc\nd e')
    expect(setIconText).toHaveBeenLastCalledWith('a\nb\nc\nd e', true, false)
  })
})
