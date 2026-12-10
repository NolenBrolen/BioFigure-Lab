import { screen, waitFor } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { setup } from '../../test/render'
import { FeatureTips, type FeatureTip } from './FeatureTips'

const tips: FeatureTip[] = [
  { id: 'export', title: 'Export', body: 'Save your figure as PNG, SVG or PDF.' },
  { id: 'frame', title: 'Add frame', body: 'Puts the icon in a frame.' },
]

function Screen({ initiallySeen = [], onSeen = () => {} }: { initiallySeen?: string[]; onSeen?: (id: string) => void }) {
  const [seen, setSeen] = useState(initiallySeen)
  return (
    <>
      <button type="button" data-feature-tip="export">
        Export
      </button>
      <button type="button" data-feature-tip="frame">
        Add frame
      </button>
      <button type="button">Elsewhere</button>
      <FeatureTips
        tips={tips}
        seen={seen}
        onSeen={(id) => {
          onSeen(id)
          setSeen((s) => [...s, id])
        }}
      />
    </>
  )
}

const dots = () => [...document.querySelectorAll('[data-tip-dot]')].map((dot) => dot.getAttribute('data-tip-dot'))

describe('FeatureTips', () => {
  beforeEach(() => {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(DOMRect.fromRect({ x: 100, y: 100, width: 80, height: 30 }))
  })
  afterEach(() => vi.restoreAllMocks())

  it('marks each button that has a tip not yet seen with a dot', () => {
    setup(<Screen initiallySeen={['frame']} />)
    expect(dots()).toEqual(['export'])
  })

  it('shows the tip when its button is pressed, and keeps it while the same button is pressed again', async () => {
    const onSeen = vi.fn()
    const { user } = setup(<Screen onSeen={onSeen} />)
    expect(screen.getByRole('status')).toBeEmptyDOMElement()
    await user.click(screen.getByRole('button', { name: 'Export' }))
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Save your figure as PNG, SVG or PDF.'))
    await user.click(screen.getByRole('button', { name: 'Export' }))
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Save your figure as PNG, SVG or PDF.'))
    expect(onSeen).not.toHaveBeenCalled()
  })

  it('closes the tip and removes its dot for good once the user presses anywhere else', async () => {
    const onSeen = vi.fn()
    const { user } = setup(<Screen onSeen={onSeen} />)
    await user.click(screen.getByRole('button', { name: 'Export' }))
    await user.click(screen.getByRole('button', { name: 'Elsewhere' }))
    expect(screen.getByRole('status')).toBeEmptyDOMElement()
    expect(onSeen).toHaveBeenCalledWith('export')
    expect(dots()).toEqual(['frame'])
    await user.click(screen.getByRole('button', { name: 'Export' }))
    expect(screen.getByRole('status')).toBeEmptyDOMElement()
  })

  it('keeps the tip in view when its button goes away after the press, until the user presses elsewhere', async () => {
    function Vanishing() {
      const [shown, setShown] = useState(true)
      return (
        <>
          {shown && (
            <button type="button" data-feature-tip="frame" onClick={() => setShown(false)}>
              Add frame
            </button>
          )}
          <button type="button">Elsewhere</button>
          <FeatureTips tips={tips} seen={[]} onSeen={() => {}} />
        </>
      )
    }
    const { user } = setup(<Vanishing />)
    await user.click(screen.getByRole('button', { name: 'Add frame' }))
    expect(screen.queryByRole('button', { name: 'Add frame' })).toBeNull()
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Puts the icon in a frame.'))
    await user.click(screen.getByRole('button', { name: 'Elsewhere' }))
    expect(screen.getByRole('status')).toBeEmptyDOMElement()
  })

  it('opens from the keyboard and closes with Escape', async () => {
    const onSeen = vi.fn()
    const { user } = setup(<Screen onSeen={onSeen} />)
    screen.getByRole('button', { name: 'Add frame' }).focus()
    await user.keyboard('{Enter}')
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Puts the icon in a frame.'))
    await user.keyboard('{Escape}')
    expect(screen.getByRole('status')).toBeEmptyDOMElement()
    expect(onSeen).toHaveBeenCalledWith('frame')
  })

  it('marks a tip without text as seen on the first press, without opening anything', async () => {
    const onSeen = vi.fn()
    const { user } = setup(
      <>
        <button type="button" data-feature-tip="new-figure">
          New figure
        </button>
        <FeatureTips tips={[{ id: 'new-figure' }]} seen={[]} onSeen={onSeen} />
      </>,
    )
    expect(dots()).toEqual(['new-figure'])
    await user.click(screen.getByRole('button', { name: 'New figure' }))
    expect(onSeen).toHaveBeenCalledWith('new-figure')
    expect(screen.getByRole('status')).toBeEmptyDOMElement()
  })

  it('opens a tip by itself when its window appears, with no dot, and closes it for good on a press elsewhere', async () => {
    const onSeen = vi.fn()
    const { user } = setup(
      <>
        <div role="dialog" data-feature-tip="start">
          <button type="button">Create</button>
        </div>
        <FeatureTips tips={[{ id: 'start', title: 'Start your figure', body: 'Pick a width.', opensItself: true }]} seen={[]} onSeen={onSeen} />
      </>,
    )
    expect(dots()).toEqual([])
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Pick a width.'))
    await user.click(screen.getByRole('button', { name: 'Create' }))
    expect(onSeen).toHaveBeenCalledWith('start')
  })

  it('closes on a second press of its button when set to close on any action', async () => {
    const onSeen = vi.fn()
    const { user } = setup(
      <>
        <button type="button" data-feature-tip="export">
          Export
        </button>
        <FeatureTips tips={tips} seen={[]} onSeen={onSeen} closeOnTargetPress />
      </>,
    )
    await user.click(screen.getByRole('button', { name: 'Export' }))
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Save your figure'))
    await user.click(screen.getByRole('button', { name: 'Export' }))
    expect(screen.getByRole('status')).toBeEmptyDOMElement()
    expect(onSeen).toHaveBeenCalledWith('export')
  })
})
