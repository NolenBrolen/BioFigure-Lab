import { fireEvent, screen } from '@testing-library/react'
import axe from 'axe-core'
import { describe, expect, it, vi } from 'vitest'

import { setup } from '../../test/render'
import { FONT_TYPE_LINE, MatplotlibImportDialog } from './MatplotlibImportDialog'

const svg = () => new File(['<svg/>'], 'chart.svg', { type: 'image/svg+xml' })

describe('MatplotlibImportDialog', () => {
  it('shows the one line of Python that keeps the text editable, before the file step', () => {
    setup(<MatplotlibImportDialog open onOpenChange={() => {}} onFile={() => {}} />)
    expect(screen.getByLabelText('Python line to copy')).toHaveTextContent(FONT_TYPE_LINE)
    expect(FONT_TYPE_LINE).toBe("plt.rcParams['svg.fonttype'] = 'none'")
    const tip = screen.getByRole('region', { name: 'Tip' })
    expect(tip).toHaveTextContent('Add this line')
    expect(tip.compareDocumentPosition(screen.getByText('Choose the SVG file.')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('copies the line and says so', async () => {
    const { user } = setup(<MatplotlibImportDialog open onOpenChange={() => {}} onFile={() => {}} />)
    await user.click(screen.getByRole('button', { name: 'Copy' }))
    expect(await navigator.clipboard.readText()).toBe(FONT_TYPE_LINE)
    expect(await screen.findByRole('button', { name: 'Copied' })).toBeVisible()
  })

  it('hands over the file that was chosen with the button', async () => {
    const onFile = vi.fn()
    const { user } = setup(<MatplotlibImportDialog open onOpenChange={() => {}} onFile={onFile} />)
    const file = svg()
    await user.upload(screen.getByTestId('matplotlib-file'), file)
    expect(onFile).toHaveBeenCalledExactlyOnceWith(file)
  })

  it('hands over a file dropped on the box, and ignores a drop of something that is not a file', () => {
    const onFile = vi.fn()
    setup(<MatplotlibImportDialog open onOpenChange={() => {}} onFile={onFile} />)
    const box = screen.getByRole('button', { name: 'Choose file…' }).parentElement as HTMLElement
    fireEvent.drop(box, { dataTransfer: { files: [], types: ['text/plain'] } })
    expect(onFile).not.toHaveBeenCalled()
    const file = svg()
    fireEvent.drop(box, { dataTransfer: { files: [file], types: ['Files'] } })
    expect(onFile).toHaveBeenCalledExactlyOnceWith(file)
  })

  it('shows progress instead of the button while a file is read, and closes with Escape', async () => {
    const onOpenChange = vi.fn()
    const { user } = setup(<MatplotlibImportDialog open busy onOpenChange={onOpenChange} onFile={() => {}} />)
    expect(screen.getByRole('status')).toHaveTextContent('Importing…')
    expect(screen.queryByRole('button', { name: 'Choose file…' })).toBeNull()
    await user.keyboard('{Escape}')
    expect(onOpenChange).toHaveBeenCalledWith(false, expect.anything())
  })

  it.each(['light', 'dark'])('has nothing axe objects to in %s mode', async (mode) => {
    document.documentElement.classList.toggle('dark', mode === 'dark')
    setup(<MatplotlibImportDialog open onOpenChange={() => {}} onFile={() => {}} />)
    const result = await axe.run(document.body, { rules: { 'color-contrast': { enabled: false }, region: { enabled: false } } })
    document.documentElement.classList.remove('dark')
    expect(result.violations).toEqual([])
  })
})
