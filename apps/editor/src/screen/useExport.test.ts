import { describe, expect, it } from 'vitest'

import { safeFileName } from './useExport'

describe('safeFileName', () => {
  it('replaces characters Windows or macOS refuse in a file name', () => {
    expect(safeFileName('a/b:c*d?"e<f>g|h')).toBe('a-b-c-d-e-f-g-h')
  })

  it('falls back to "figure" when nothing is left', () => {
    expect(safeFileName('   ')).toBe('figure')
  })
})
