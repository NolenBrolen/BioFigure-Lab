// @vitest-environment jsdom
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'

import { LiveTextArea, NumberField } from './fields'

function Zoom() {
  const [zoom, setZoom] = useState(3)
  return <NumberField label="Zoom" value={zoom} min={0.6} max={10} onCommit={setZoom} />
}

function Size({ onCommit }: { onCommit: (value: number) => void }) {
  return <NumberField label="Size" value={1} min={0} max={10000} onCommit={onCommit} />
}

describe('NumberField with a decimal comma (BIO-188)', () => {
  it('takes "3,5" and a pasted "1.234,5" as numbers', async () => {
    const user = userEvent.setup()
    const onCommit = vi.fn()
    render(<Size onCommit={onCommit} />)
    const field = screen.getByRole('textbox', { name: 'Size' })
    await user.clear(field)
    await user.type(field, '3,5{Enter}')
    expect(onCommit).toHaveBeenLastCalledWith(3.5)
    await user.clear(field)
    await user.click(field)
    await user.paste('1.234,5')
    await user.keyboard('{Enter}')
    expect(onCommit).toHaveBeenLastCalledWith(1234.5)
  })
})

describe('NumberField', () => {
  it('always shows the value used, also when a second wrong value comes to the same one (BIO-161)', async () => {
    const user = userEvent.setup()
    render(<Zoom />)
    const field = () => screen.getByRole('textbox', { name: 'Zoom' })
    for (const typed of ['0', '-4']) {
      await user.clear(field())
      await user.type(field(), `${typed}{Enter}`)
      expect(field()).toHaveValue('0.6')
    }
  })
})

describe('LiveTextArea', () => {
  it('Enter finishes by default and Shift+Enter starts a new line; with enterIsNewLine it is the other way round', async () => {
    const user = userEvent.setup()
    const onDone = vi.fn()
    const { rerender } = render(<LiveTextArea label="T" value="" onType={() => undefined} onDone={onDone} />)
    const box = screen.getByRole('textbox', { name: 'T' })
    await user.click(box)
    await user.keyboard('a{Shift>}{Enter}{/Shift}b')
    expect((box as HTMLTextAreaElement).value).toBe('a\nb')
    await user.keyboard('{Enter}')
    expect(onDone).toHaveBeenCalledTimes(1)
    rerender(<LiveTextArea label="T" value="" onType={() => undefined} onDone={onDone} enterIsNewLine />)
    await user.click(box)
    await user.keyboard('{Enter}')
    expect(onDone).toHaveBeenCalledTimes(1)
    await user.keyboard('{Control>}{Enter}{/Control}')
    expect(onDone).toHaveBeenCalledTimes(2)
  })

  it('with maxLines, Enter does nothing on the last line and pasted lines past it join that line', async () => {
    const user = userEvent.setup()
    render(<LiveTextArea label="T" value="" onType={() => undefined} onDone={() => undefined} enterIsNewLine maxLines={2} />)
    const box = screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'T' })
    await user.click(box)
    await user.keyboard('a{Enter}b{Enter}c')
    expect(box.value.split('\n')).toHaveLength(2)
    await user.paste('x\ny\nz')
    expect(box.value.split('\n')).toHaveLength(2)
  })
})
