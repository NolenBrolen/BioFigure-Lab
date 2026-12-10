import { screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { setup } from '../../test/render'
import { ColorInput, readHex, undimColor } from './ColorInput'

function renderInput(props: Partial<Parameters<typeof ColorInput>[0]> = {}) {
  const onChange = vi.fn()
  const view = setup(<ColorInput label="Fill" look="fill" value="#dbeafe" onChange={onChange} noneLabel="No fill" {...props} />)
  return { ...view, onChange }
}

describe('ColorInput', () => {
  it('shows the hex code without # and applies a typed one on Enter', async () => {
    const { user, onChange } = renderInput()
    const field = screen.getByRole('textbox', { name: 'Fill' })
    expect(field).toHaveValue('DBEAFE')
    await user.clear(field)
    await user.type(field, 'f00{Enter}')
    expect(onChange).toHaveBeenCalledWith('#ff0000')
  })

  it('keeps the page dimmed while the eyedropper looks, and undoes the dimming in the picked color (BIO-202)', async () => {
    let whileLooking: boolean | undefined
    class FakeEyeDropper {
      open() {
        whileLooking = document.documentElement.hasAttribute('data-picking')
        return Promise.resolve({ sRGBHex: '#d9d9d9' })
      }
    }
    vi.stubGlobal('EyeDropper', FakeEyeDropper)
    document.documentElement.dataset.theme = 'dark'
    document.documentElement.style.setProperty('--page-dim', '0.85')
    try {
      const { user, onChange } = renderInput()
      await user.click(screen.getByRole('button', { name: 'Fill colors' }))
      await user.click(screen.getByRole('button', { name: 'Pick from the screen' }))
      await vi.waitFor(() => expect(onChange).toHaveBeenCalledWith('#ffffff'))
      expect(whileLooking).toBe(false)
    } finally {
      vi.unstubAllGlobals()
      delete document.documentElement.dataset.theme
      document.documentElement.style.removeProperty('--page-dim')
    }
  })

  it('undimColor turns D9D9D9 at 0.85 back into white and leaves colors alone at 1', () => {
    expect(undimColor('#d9d9d9', 0.85)).toBe('#ffffff')
    expect(undimColor('#2563eb', 1)).toBe('#2563eb')
    expect(undimColor('#808080', 0.5)).toBe('#ffffff')
  })

  it('puts the old code back when the typed one is not a color', async () => {
    const { user, onChange } = renderInput()
    const field = screen.getByRole('textbox', { name: 'Fill' })
    await user.clear(field)
    await user.type(field, 'blue{Enter}')
    expect(onChange).not.toHaveBeenCalled()
    expect(field).toHaveValue('DBEAFE')
  })

  it('opens swatches from its button and applies a picked one, staying open', async () => {
    const { user, onChange } = renderInput({ used: () => ['#2563eb'] })
    await user.click(screen.getByRole('button', { name: 'Fill colors' }))
    const menu = await screen.findByRole('dialog', { name: 'Fill' })
    expect(screen.getByRole('group', { name: 'In this figure' })).toBeInTheDocument()
    await user.click(screen.getAllByRole('button', { name: '#009E73' })[0]!)
    expect(onChange).toHaveBeenCalledWith('#009e73')
    expect(menu).toBeInTheDocument()
  })

  it('takes the color away with the none button', async () => {
    const { user, onChange } = renderInput()
    await user.click(screen.getByRole('button', { name: 'Fill colors' }))
    await user.click(await screen.findByRole('button', { name: 'No fill' }))
    expect(onChange).toHaveBeenCalledWith(null)
  })

  it('takes the color away when "none" is typed or the field is cleared', async () => {
    const { user, onChange } = renderInput()
    const field = screen.getByRole('textbox', { name: 'Fill' })
    await user.clear(field)
    await user.type(field, 'None{Enter}')
    expect(onChange).toHaveBeenLastCalledWith(null)
    await user.clear(field)
    await user.tab()
    expect(onChange).toHaveBeenCalledTimes(2)
    expect(onChange).toHaveBeenLastCalledWith(null)
  })

  it('keeps the color on "none" or an empty field when there must be one', async () => {
    const { user, onChange } = renderInput({ noneLabel: undefined })
    const field = screen.getByRole('textbox', { name: 'Fill' })
    await user.clear(field)
    await user.type(field, 'none{Enter}')
    expect(onChange).not.toHaveBeenCalled()
    expect(field).toHaveValue('DBEAFE')
  })

  it('shows several colors as an empty "Mixed" field that stays mixed until something is typed', async () => {
    const { user, onChange } = renderInput({ value: undefined, mixed: true })
    const field = screen.getByRole('textbox', { name: 'Fill' })
    expect(field).toHaveValue('')
    expect(field).toHaveAttribute('placeholder', 'Mixed')
    await user.click(field)
    await user.tab()
    expect(onChange).not.toHaveBeenCalled()
    await user.type(field, '000000{Enter}')
    expect(onChange).toHaveBeenCalledWith('#000000')
  })

  it('reads short and long hex codes', () => {
    expect(readHex('#ABC')).toBe('#aabbcc')
    expect(readHex(' 1f2937 ')).toBe('#1f2937')
    expect(readHex('12345')).toBeUndefined()
  })
})
