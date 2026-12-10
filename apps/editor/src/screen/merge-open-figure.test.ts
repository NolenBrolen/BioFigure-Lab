import { describe, expect, it } from 'vitest'

import { mergeOpenFigure } from './merge-open-figure'

const saved = { name: 'Fig', pageWidth: 100, pageHeight: 100, slides: [['a', 'a0'], ['b', 'b0']] as [string, string][] }
const slide = (id: string, canvas: string) => ({ id, canvas })

describe('mergeOpenFigure', () => {
  const makeId = () => 'clash-1'

  it('takes the slide from the side that changed it, keeping unsaved edits of this device', () => {
    const merged = mergeOpenFigure(saved as never, { name: 'Fig', slides: [slide('a', 'a-mine'), slide('b', 'b0')] }, { name: 'Fig', slides: [slide('a', 'a0'), slide('b', 'b-theirs')] }, makeId)
    expect(merged.slides.map((s) => s.canvas)).toEqual(['a-mine', 'b-theirs'])
    expect(merged.clashes).toEqual([])
  })

  it('when both changed the same slide, the other side keeps it and this one goes after it as a clash copy', () => {
    const merged = mergeOpenFigure(saved as never, { name: 'Fig', slides: [slide('a', 'a-mine'), slide('b', 'b0')] }, { name: 'Fig', slides: [slide('a', 'a-theirs'), slide('b', 'b0')] }, makeId)
    expect(merged.slides.map((s) => s.canvas)).toEqual(['a-theirs', 'a-mine', 'b0'])
    expect(merged.slides[1]).toMatchObject({ id: 'clash-1', clashCopy: true })
    expect(merged.clashes).toEqual([1])
  })
})
