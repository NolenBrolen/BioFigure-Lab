import { describe, expect, it } from 'vitest'

import { parseNumber } from './format'

describe('parseNumber (BIO-188)', () => {
  it('takes a point or a comma as the decimal mark', () => {
    expect(parseNumber('3.5')).toBe(3.5)
    expect(parseNumber('3,5')).toBe(3.5)
    expect(parseNumber(',5')).toBe(0.5)
    expect(parseNumber('12')).toBe(12)
  })

  it('reads the last mark as the decimal one when both appear', () => {
    expect(parseNumber('1.234,5')).toBe(1234.5)
    expect(parseNumber('1,234.5')).toBe(1234.5)
    expect(parseNumber('-1.234.567,25')).toBe(-1234567.25)
  })

  it('reads a repeated mark as a thousands separator', () => {
    expect(parseNumber('1,234,567')).toBe(1234567)
    expect(parseNumber('1.234.567')).toBe(1234567)
    expect(parseNumber('1,23,456')).toBeNull()
  })

  it('reads a single mark as the decimal one, also in "1,234"', () => {
    expect(parseNumber('1,234')).toBe(1.234)
    expect(parseNumber('1.234')).toBe(1.234)
  })

  it('takes spaces, signs and the real minus sign', () => {
    expect(parseNumber('  +3,5 ')).toBe(3.5)
    expect(parseNumber('−2,5')).toBe(-2.5)
    expect(parseNumber('-2.5')).toBe(-2.5)
    expect(parseNumber('1 234,5')).toBe(1234.5)
    expect(parseNumber('1\u202f234\u00a0567')).toBe(1234567)
  })

  it('takes a power of ten', () => {
    expect(parseNumber('1e-3')).toBe(0.001)
    expect(parseNumber('1,5e3')).toBe(1500)
  })

  it('gives null for anything that is not a number', () => {
    for (const text of ['', ' ', 'abc', 'n/a', '1,2,3x', '1.2,3.4', '.', ',', '1,234.5,6', '3,5 mm']) expect(parseNumber(text), text).toBeNull()
  })
})
