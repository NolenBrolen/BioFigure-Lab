import { describe, expect, it } from 'vitest'

import { colorBar, colorScale, EMPTY_FILL, formatValue } from './chart-color-scale'
import { roughMeasure } from './chart-model'

describe('color scale ranges', () => {
  it('keeps a two-sided scale symmetric round its center, or lets each side run to its own end', () => {
    const symmetric = colorScale({ scale: 'blue-red', min: null, max: null }, [-1, 4])
    expect([symmetric.min, symmetric.max]).toEqual([-4, 4])
    const free = colorScale({ scale: 'blue-red', min: null, max: null, symmetric: false }, [-1, 4])
    expect([free.min, free.max]).toEqual([-1, 4])
  })

  it('puts the center in the middle even when every value lies on one side of it', () => {
    const scale = colorScale({ scale: 'blue-red', min: null, max: null, symmetric: false }, [2, 5])
    expect(scale.min).toBeLessThan(0)
    expect(scale.color(0)).toBe(colorScale({ scale: 'blue-red', min: -1, max: 1 }, []).color(0))
  })

  it('gives empty values the neutral gray and holds values past the ends at the end color', () => {
    const scale = colorScale({ scale: 'grays', min: 0, max: 10 }, [])
    expect(scale.color(null)).toBe(EMPTY_FILL)
    expect(scale.color(99)).toBe(scale.color(10))
    expect(scale.color(-99)).toBe(scale.color(0))
  })

  it('writes a value that rounds to zero as 0, not -0.00', () => {
    expect(formatValue(-0.001, 2)).toBe('0.00')
    expect(formatValue(-0.5, 2)).toBe('-0.50')
  })
})

describe('color bar', () => {
  it('draws the strip in slices that overlap a little, so no background line shows between them', () => {
    const bar = colorBar(colorScale({ scale: 'grays', min: 0, max: 1 }, []), { height: 120, size: 10, font: 'Arial', ink: '#000', title: '', measure: roughMeasure }).draw({ x: 0, y: 0 })
    const slices = bar.rects
    expect(slices.length).toBeGreaterThan(10)
    for (const [i, slice] of slices.slice(0, -1).entries()) expect(slice.y + slice.height).toBeGreaterThan(slices[i + 1]!.y)
  })
})
