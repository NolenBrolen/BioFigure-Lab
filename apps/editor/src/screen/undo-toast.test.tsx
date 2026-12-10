import { describe, expect, it, vi } from 'vitest'

import { undoToast } from './undo-toast'

function setup(stillLast: () => boolean) {
  let listener = () => {}
  const stop = vi.fn()
  const figure = {
    undo: vi.fn(),
    stillLastStep: () => stillLast,
    subscribe: (next: () => void) => {
      listener = next
      return stop
    },
  }
  let onClick = () => {}
  let onClose = () => {}
  const toasts = {
    add: vi.fn((options: { actionProps: { onClick: () => void }; onClose: () => void }) => {
      onClick = options.actionProps.onClick
      onClose = options.onClose
      return 'toast-1'
    }),
    close: vi.fn(),
  }
  undoToast(toasts as unknown as Parameters<typeof undoToast>[0], figure as unknown as Parameters<typeof undoToast>[1], 'Deleted')
  return { figure, toasts, stop, click: () => onClick(), close: () => onClose(), change: () => listener() }
}

describe('undoToast', () => {
  it('Undo takes back the change while it is still the last step', () => {
    const { figure, toasts, click } = setup(() => true)
    click()
    expect(figure.undo).toHaveBeenCalledTimes(1)
    expect(toasts.close).toHaveBeenCalledWith('toast-1')
  })

  it('closes itself when something else changes, so its Undo cannot hit another step', () => {
    let last = true
    const { toasts, change } = setup(() => last)
    change()
    expect(toasts.close).not.toHaveBeenCalled()
    last = false
    change()
    expect(toasts.close).toHaveBeenCalledWith('toast-1')
  })

  it('never undoes a step that is no longer the last one', () => {
    const { figure, click } = setup(() => false)
    click()
    expect(figure.undo).not.toHaveBeenCalled()
  })

  it('stops listening once the toast is closed', () => {
    const { stop, close } = setup(() => true)
    close()
    expect(stop).toHaveBeenCalled()
  })
})
