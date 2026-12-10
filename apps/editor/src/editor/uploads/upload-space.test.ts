import { describe, expect, it } from 'vitest'

import { formatBytes, spaceReport } from './upload-space'

describe('the space used line', () => {
  it('writes sizes short', () => {
    expect(formatBytes(0)).toBe('0 B')
    expect(formatBytes(820_000)).toBe('820 KB')
    expect(formatBytes(142_300_000)).toBe('142 MB')
    expect(formatBytes(1_234_000_000)).toBe('1.2 GB')
  })

  it('warns, without blocking, when more than 80% of the browser’s room is used', () => {
    const fine = spaceReport(142_000_000, 300_000_000, 1_000_000_000)
    expect(fine).toMatchObject({ low: false, text: 'Uploads use 142 MB of about 1 GB · in this browser' })
    expect(fine.warning).toBeUndefined()
    expect(fine.bar).toBeCloseTo(0.142)
    const low = spaceReport(930_000_000, 850_000_000, 1_000_000_000)
    expect(low.low).toBe(true)
    expect(low.warning).toMatch(/running low/)
  })

  it('says so when nothing is uploaded, and copes with a browser that gives no estimate', () => {
    expect(spaceReport(0, undefined, undefined).text).toBe('Nothing uploaded yet')
    const unknown = spaceReport(5_000_000, undefined, undefined)
    expect(unknown).toMatchObject({ low: false, bar: 0, text: 'Uploads use 5 MB · in this browser' })
  })
})
