import { describe, expect, it } from 'vitest'

import { faceUrls } from './export-fonts'
import { DEFAULT_FONT } from './fonts'

describe('the font files an export loads', () => {
  it('include the Cyrillic files, so Ukrainian text keeps its letters in an SVG or PDF export', () => {
    const urls = faceUrls(DEFAULT_FONT, 400, false)
    expect(urls.some((url) => /inter-cyrillic-400-normal/.test(url))).toBe(true)
    expect(urls.some((url) => /inter-cyrillic-ext-400-normal/.test(url))).toBe(true)
    // The Latin and Greek files are still there.
    expect(urls.some((url) => /inter-latin-400-normal/.test(url))).toBe(true)
    expect(urls.some((url) => /inter-greek-400-normal/.test(url))).toBe(true)
  })
})
