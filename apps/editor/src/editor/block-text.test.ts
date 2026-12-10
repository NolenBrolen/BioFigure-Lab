import { Point } from 'fabric'
import { describe, expect, it } from 'vitest'

import { onSpot, parseScaleText, type TextSpot } from './block-text'

describe('block text', () => {
  it('a typed scale-bar text gives a length and a unit: "20", "20 µm", "0.5mm", "um" meaning µm; anything else gives nothing', () => {
    expect(parseScaleText('20')).toEqual({ length: 20 })
    expect(parseScaleText('20 µm')).toEqual({ length: 20, unit: 'µm' })
    expect(parseScaleText('20 um')).toEqual({ length: 20, unit: 'µm' })
    expect(parseScaleText('0.5mm')).toEqual({ length: 0.5, unit: 'mm' })
    expect(parseScaleText('0,5 mm')).toEqual({ length: 0.5, unit: 'mm' })
    expect(parseScaleText('20 furlongs')).toBeUndefined()
    expect(parseScaleText('0')).toBeUndefined()
    expect(parseScaleText('abc')).toBeUndefined()
    expect(parseScaleText('')).toBeUndefined()
  })

  it('a point counts as on a text when it is inside its box or within a little slack of it', () => {
    const spot = { center: new Point(100, 50), width: 40, height: 10 } as TextSpot
    expect(onSpot(spot, { x: 100, y: 50 })).toBe(true)
    expect(onSpot(spot, { x: 123, y: 50 })).toBe(true)
    expect(onSpot(spot, { x: 124, y: 50 })).toBe(false)
    expect(onSpot(spot, { x: 100, y: 58 })).toBe(true)
    expect(onSpot(spot, { x: 100, y: 59 })).toBe(false)
  })
})
