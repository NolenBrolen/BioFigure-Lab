import { describe, expect, it } from 'vitest'

import { EDITOR_PHONE_QUERY, PHONE_QUERY } from './use-media-query'

type Screen = { width: number; height: number; touch: boolean }

/** Enough of CSS media queries for these two: comma means "or", and each part is `and`-ed. */
const matches = (query: string, screen: Screen) =>
  query.split(', ').some((part) =>
    part.split(' and ').every((term) => {
      if (term === '(pointer: coarse)') return screen.touch
      const size = /^\(max-(width|height): ([\d.]+)px\)$/.exec(term)
      if (!size) throw new Error(`Unknown term ${term}`)
      return screen[size[1] as 'width' | 'height'] <= Number(size[2])
    }),
  )

describe('which screens get the phone editor (BIO-205)', () => {
  it.each([
    ['a phone', { width: 390, height: 844, touch: true }, true],
    ['a phone turned sideways', { width: 844, height: 390, touch: true }, true],
    ['a large phone turned sideways', { width: 1100, height: 480, touch: true }, true],
    ['a tablet held upright', { width: 820, height: 1180, touch: true }, true],
    ['a tablet turned sideways', { width: 1180, height: 820, touch: true }, false],
    ['a narrow window with a mouse', { width: 700, height: 900, touch: false }, true],
    ['a half-screen window with a mouse', { width: 900, height: 900, touch: false }, false],
    ['a short window with a mouse', { width: 1440, height: 450, touch: false }, false],
    ['a laptop', { width: 1440, height: 900, touch: false }, false],
  ])('%s', (_, screen, phone) => {
    expect(matches(EDITOR_PHONE_QUERY, screen)).toBe(phone)
  })

  it('leaves the other screens going by width alone', () => {
    expect(matches(PHONE_QUERY, { width: 820, height: 1180, touch: true })).toBe(false)
  })
})
