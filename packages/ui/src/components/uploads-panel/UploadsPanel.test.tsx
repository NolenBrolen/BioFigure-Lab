import { fireEvent, screen } from '@testing-library/react'
import axe from 'axe-core'
import { describe, expect, it, vi } from 'vitest'

import { setup } from '../../test/render'
import { UploadsPanel, type UploadsPanelProps } from './UploadsPanel'

const SQUARE = 'data:image/gif;base64,R0lGODlhAQABAAAAACw='

const base = (over: Partial<UploadsPanelProps> = {}): UploadsPanelProps => ({
  items: [
    { id: 'a1', name: 'blot.png', src: SQUARE },
    { id: 'b2', name: 'logo.svg', src: SQUARE },
  ],
  spaceText: 'Uploads use 142 MB of about 1 GB',
  spaceUsed: 0.14,
  dragType: 'application/x-test-upload',
  onUpload: vi.fn(),
  onFiles: vi.fn(),
  onPlace: vi.fn(),
  onRemove: vi.fn(),
  onCancelUpload: vi.fn(),
  ...over,
})

describe('UploadsPanel', () => {
  it('adds a picture to the page when its thumbnail is clicked, and the keyboard reaches it too', async () => {
    const props = base()
    const { user } = setup(<UploadsPanel {...props} />)
    await user.click(screen.getByRole('button', { name: 'Add logo.svg to the page' }))
    expect(props.onPlace).toHaveBeenCalledWith('b2')
    // From the Upload button, one Tab reaches the first thumbnail.
    screen.getByRole('button', { name: 'Upload picture' }).focus()
    await user.tab()
    expect(screen.getByRole('button', { name: 'Add blot.png to the page' })).toHaveFocus()
    await user.keyboard('{Enter}')
    expect(props.onPlace).toHaveBeenLastCalledWith('a1')
  })

  it('removes a picture with its own button, without adding it to the page', async () => {
    const props = base()
    const { user } = setup(<UploadsPanel {...props} />)
    await user.click(screen.getByRole('button', { name: 'Remove blot.png' }))
    expect(props.onRemove).toHaveBeenCalledExactlyOnceWith('a1')
    expect(props.onPlace).not.toHaveBeenCalled()
  })

  it('carries the picture under the drag type, so dropping it on the page can place it', () => {
    setup(<UploadsPanel {...base()} />)
    const setData = vi.fn()
    fireEvent.dragStart(screen.getByRole('button', { name: 'Add blot.png to the page' }).closest('li')!, { dataTransfer: { setData, effectAllowed: '' } })
    expect(setData).toHaveBeenCalledWith('application/x-test-upload', 'a1')
  })

  it('shows an empty panel with no list, and Upload picture asks to open the file picker', async () => {
    const props = base({ items: [] })
    const { user } = setup(<UploadsPanel {...props} />)
    expect(screen.queryByRole('list', { name: 'My uploads' })).not.toBeInTheDocument()
    expect(screen.getByText('Drag a picture here')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Upload picture' }))
    expect(props.onUpload).toHaveBeenCalledOnce()
  })

  it('hands files dropped on the drop zone to the screen', () => {
    const props = base()
    setup(<UploadsPanel {...props} />)
    const file = new File(['x'], 'cell.png', { type: 'image/png' })
    fireEvent.drop(screen.getByText('Drag a picture here').parentElement!, { dataTransfer: { files: [file], types: ['Files'] } })
    expect(props.onFiles).toHaveBeenCalledWith([file])
  })

  it('shows the file being added with a Cancel button, and a note when space runs low', async () => {
    const props = base({ uploading: { name: 'big.png', detail: 'Adding · 62% of 4.8 MB', progress: 0.62 }, warning: 'Browser space is running low.', spaceLow: true, spaceUsed: 0.93 })
    const { user } = setup(<UploadsPanel {...props} />)
    expect(screen.getByRole('status')).toHaveTextContent('big.png')
    expect(screen.getByRole('note')).toHaveTextContent('running low')
    expect(screen.getByRole('progressbar', { name: 'Browser space used by uploads' })).toHaveAttribute('aria-valuenow', '93')
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(props.onCancelUpload).toHaveBeenCalledOnce()
  })

  it('keeps the grid the same size while loading, and has nothing axe objects to', async () => {
    const { container } = setup(<UploadsPanel {...base({ loading: true })} />)
    expect(screen.getByRole('list', { name: 'My uploads' })).toHaveAttribute('aria-busy', 'true')
    expect(container.querySelectorAll('li')).toHaveLength(6)
    const result = await axe.run(document.body, { rules: { 'color-contrast': { enabled: false }, region: { enabled: false } } })
    expect(result.violations).toEqual([])
  })
})
