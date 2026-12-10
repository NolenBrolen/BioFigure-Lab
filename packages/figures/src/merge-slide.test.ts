import { describe, expect, it } from 'vitest'

import { mergeSlideCanvas } from './merge-slide'

type Obj = { figureId: string; left?: number; fill?: string; objects?: Obj[] }
const rect = (figureId: string, left = 0, fill = 'red'): Obj => ({ figureId, left, fill })
const slide = (objects: Obj[], extra: Record<string, unknown> = {}) => JSON.stringify({ version: '7.0.0', objects, ...extra })
const objectsOf = (canvas: string | undefined) => (JSON.parse(canvas ?? '{}') as { objects: Obj[] }).objects

describe('mergeSlideCanvas (BIO-271)', () => {
  const base = slide([rect('a'), rect('b')])

  it('joins two changes to different objects on the same slide', () => {
    const result = mergeSlideCanvas(base, slide([rect('a', 50), rect('b')]), slide([rect('a'), rect('b', 80)]))
    expect(objectsOf(result?.canvas)).toEqual([rect('a', 50), rect('b', 80)])
  })

  it('gives up when both sides changed the same object differently', () => {
    expect(mergeSlideCanvas(base, slide([rect('a', 50), rect('b')]), slide([rect('a', 60), rect('b')]))).toBeNull()
  })

  it('keeps objects added on either side, and an object changed here though deleted there', () => {
    const local = slide([rect('a', 50), rect('b'), rect('new-here')])
    const remote = slide([rect('b'), rect('new-there')])
    expect(objectsOf(mergeSlideCanvas(base, local, remote)?.canvas)).toEqual([rect('a', 50), rect('b'), rect('new-here'), rect('new-there')])
  })

  it('deletes an object deleted on one side and untouched on the other', () => {
    expect(objectsOf(mergeSlideCanvas(base, slide([rect('b', 9)]), slide([rect('a'), rect('b')]))?.canvas)).toEqual([rect('b', 9)])
  })

  it('takes the restacking of the side that restacked, with the other side’s edits', () => {
    const result = mergeSlideCanvas(base, slide([rect('b'), rect('a')]), slide([rect('a', 5), rect('b')]))
    expect(objectsOf(result?.canvas)).toEqual([rect('b'), rect('a', 5)])
    // Both restacked, differently.
    const three = slide([rect('a'), rect('b'), rect('c')])
    expect(mergeSlideCanvas(three, slide([rect('b'), rect('a'), rect('c')]), slide([rect('a'), rect('c'), rect('b')]))).toBeNull()
  })

  it('merges the slide’s own settings per key, and gives up on what it can’t tell apart', () => {
    const letters = { style: 'small' }
    const result = mergeSlideCanvas(base, slide([rect('a', 1), rect('b')]), slide([rect('a'), rect('b')], { letters }))
    expect(JSON.parse(result?.canvas ?? '')).toMatchObject({ letters, objects: [rect('a', 1), rect('b')] })
    // Objects without ids (figures from before arrows could stick).
    expect(mergeSlideCanvas(slide([]), JSON.stringify({ objects: [{ left: 1 }] }), JSON.stringify({ objects: [{ left: 2 }] }))).toBeNull()
    // Grouped on one side while one of its parts changed on the other: the part would show twice.
    expect(mergeSlideCanvas(base, slide([{ figureId: 'g', objects: [rect('a'), rect('b')] }]), slide([rect('a', 7), rect('b')]))).toBeNull()
  })
})
