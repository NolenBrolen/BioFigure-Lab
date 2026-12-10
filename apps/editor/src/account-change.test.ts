import { describe, expect, it } from 'vitest'

import { staysAfterAccountChange } from './account-change'

describe('staysAfterAccountChange', () => {
  it('keeps the Icon Arena open when someone signs in there, and sends every other page back to the start', () => {
    expect(staysAfterAccountChange('#/arena')).toBe(true)
    expect(staysAfterAccountChange('')).toBe(false)
    expect(staysAfterAccountChange('#/figure/abc')).toBe(false)
    expect(staysAfterAccountChange('#/account')).toBe(false)
  })
})
