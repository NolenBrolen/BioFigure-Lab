// @vitest-environment jsdom
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { ValueField } from './HeatmapProperties'

describe('ValueField with limits (BIO-276)', () => {
  const setup = (value = 0.05) => {
    const onCommit = vi.fn()
    render(<ValueField label="p cut-off" value={value} onCommit={onCommit} isValid={(v) => v > 0 && v <= 1} invalidHint="Enter a p value above 0 and up to 1" />)
    return { onCommit, field: screen.getByRole<HTMLInputElement>('textbox', { name: 'p cut-off' }), user: userEvent.setup() }
  }

  it('puts the last good value back when a refused one is left, and says what is allowed', async () => {
    const { onCommit, field, user } = setup()
    await user.clear(field)
    await user.type(field, '2')
    await user.tab()
    expect(onCommit).not.toHaveBeenCalled()
    expect(field.value).toBe('0.05')
    expect(screen.getByText('Enter a p value above 0 and up to 1')).toBeTruthy()
    // 0 is refused too.
    await user.clear(field)
    await user.type(field, '0')
    await user.tab()
    expect(onCommit).not.toHaveBeenCalled()
    expect(field.value).toBe('0.05')
  })

  it('takes a good value and drops the hint when the field is used again', async () => {
    const { onCommit, field, user } = setup()
    await user.clear(field)
    await user.type(field, '7')
    await user.tab()
    expect(screen.getByText('Enter a p value above 0 and up to 1')).toBeTruthy()
    await user.click(field)
    expect(screen.queryByText('Enter a p value above 0 and up to 1')).toBeNull()
    await user.clear(field)
    await user.type(field, '0.01{Enter}')
    expect(onCommit).toHaveBeenCalledWith(0.01)
  })
})
