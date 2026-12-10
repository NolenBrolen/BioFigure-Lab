import { i18n, LANGUAGE_KEY, setLanguage } from '@biofigure-lab/i18n'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import axe from 'axe-core'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { setup } from '../../test/render'
import { LanguageMenu } from './LanguageMenu'

/** Accessibility problems axe finds in the page. Color contrast needs real layout, so Storybook's a11y panel checks that. */
async function violations() {
  const result = await axe.run(document.body, { rules: { 'color-contrast': { enabled: false }, region: { enabled: false } } })
  return result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html).join(', ')}`)
}

afterEach(async () => {
  await setLanguage('en')
  localStorage.clear()
  document.documentElement.classList.remove('dark')
})

async function openLanguages(user: ReturnType<typeof setup>['user'], button = 'Language') {
  await user.click(screen.getByRole('button', { name: button }))
  return screen.findByRole('menuitemradio', { name: 'Deutsch' })
}

describe('LanguageMenu', () => {
  it('lists all seven languages with the current one checked', async () => {
    const { user } = setup(<LanguageMenu />)
    await openLanguages(user)
    expect(screen.getByRole('menuitemradio', { name: 'English' })).toHaveAttribute('aria-checked', 'true')
    expect(screen.getByRole('menuitemradio', { name: 'Deutsch' })).toHaveAttribute('aria-checked', 'false')
    const names = screen.getAllByRole('menuitemradio').map((item) => item.textContent)
    expect(names).toEqual(['English', 'Deutsch', 'Español', 'Français', 'Português (Brasil)', 'Русский', 'Українська'])
    const ukrainian = screen.getByRole('menuitemradio', { name: /Українська/ })
    expect(ukrainian).toHaveAttribute('aria-checked', 'false')
    expect(ukrainian).not.toHaveAttribute('aria-disabled', 'true')
  })

  it('switches to Українська and remembers the choice', async () => {
    const { user } = setup(<LanguageMenu />)
    await openLanguages(user)
    fireEvent.click(screen.getByRole('menuitemradio', { name: /Українська/ }))
    expect(localStorage.getItem(LANGUAGE_KEY)).toBe('uk')
    await waitFor(() => expect(i18n.resolvedLanguage).toBe('uk'))
  })

  it('switches to Deutsch at once, redraws the button in German and remembers the choice', async () => {
    const { user } = setup(<LanguageMenu />)
    fireEvent.click(await openLanguages(user))
    expect(localStorage.getItem(LANGUAGE_KEY)).toBe('de')
    // No reload: the same button is now named in German.
    expect(await screen.findByRole('button', { name: 'Sprache' })).toBeInTheDocument()
  })

  it('on a phone it is the same flat list', async () => {
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('max-width'), media: query, addEventListener: () => undefined, removeEventListener: () => undefined }))
    try {
      const { user } = setup(<LanguageMenu />)
      await user.click(await openLanguages(user))
      expect(localStorage.getItem(LANGUAGE_KEY)).toBe('de')
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('opens and moves through the list from the keyboard, and Escape gives focus back to the button', async () => {
    const { user } = setup(<LanguageMenu />)
    const button = screen.getByRole('button', { name: 'Language' })
    button.focus()
    await user.keyboard('{Enter}')
    await screen.findByRole('menu')
    await user.keyboard('{ArrowDown}{Enter}')
    expect(localStorage.getItem(LANGUAGE_KEY)).toBe('de')
    await waitFor(() => expect(screen.queryByRole('menu')).not.toBeInTheDocument())
    await user.keyboard('{Enter}')
    await screen.findByRole('menu')
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('menu')).not.toBeInTheDocument())
    await waitFor(() => expect(screen.getByRole('button', { name: 'Sprache' })).toHaveFocus())
  })

  it('in the text look shows the current code, and the code changes after picking Deutsch', async () => {
    const { user } = setup(<LanguageMenu look="text" />)
    expect(screen.getByRole('button', { name: 'Language EN' })).toBeInTheDocument()
    fireEvent.click(await openLanguages(user, 'Language EN'))
    expect(await screen.findByRole('button', { name: 'Sprache DE' })).toBeInTheDocument()
  })

  it.each(['light', 'dark'])('has no accessibility problems in %s', async (theme) => {
    document.documentElement.classList.toggle('dark', theme === 'dark')
    const { user } = setup(<LanguageMenu />)
    await openLanguages(user)
    expect(await violations()).toEqual([])
  })

  it('in the text look has no accessibility problems', async () => {
    const { user } = setup(<LanguageMenu look="text" />)
    await openLanguages(user, 'Language EN')
    expect(await violations()).toEqual([])
  })
})
