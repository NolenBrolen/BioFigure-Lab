import { describe, expect, it } from 'vitest'

import { mergeFigure, type MergeState } from './merge'

const page = { width: 174, height: 120 }
const fig = (slides: [string, string][], extra: Partial<MergeState> = {}): MergeState => ({
  name: 'Figure',
  page,
  deletedAt: null,
  slides: slides.map(([id, hash]) => ({ id, hash })),
  ...extra,
})
let n = 0
const newId = () => `copy${++n}`
const ids = (r: { slides: { id: string }[] }) => r.slides.map((s) => s.id)

describe('mergeFigure', () => {
  it('takes each side’s changes to different slides', () => {
    const base = fig([['a', '1'], ['b', '1']])
    const result = mergeFigure(base, fig([['a', '2'], ['b', '1']]), fig([['a', '1'], ['b', '3']]), newId)
    expect(result.slides).toEqual([
      { id: 'a', hash: '2', from: 'local' },
      { id: 'b', hash: '3', from: 'remote' },
    ])
    expect(result.clashes).toEqual([])
  })

  it('keeps the server’s version of a slide changed on both sides and adds this device’s right after it', () => {
    const base = fig([['a', '1'], ['b', '1'], ['c', '1']])
    const result = mergeFigure(base, fig([['a', '1'], ['b', 'here'], ['c', '1']]), fig([['a', '1'], ['b', 'there'], ['c', '1']]), () => 'new')
    expect(result.slides).toEqual([
      { id: 'a', hash: '1', from: 'remote' },
      { id: 'b', hash: 'there', from: 'remote' },
      { id: 'new', hash: 'here', from: 'local', copyOf: 'b' },
      { id: 'c', hash: '1', from: 'remote' },
    ])
    expect(result.clashes).toEqual(['b'])
  })

  it('keeps a slide deleted on one side but changed on the other, and drops one deleted and untouched', () => {
    const base = fig([['a', '1'], ['b', '1'], ['c', '1']])
    // Here: b deleted, c changed. There: c deleted, a untouched.
    const result = mergeFigure(base, fig([['a', '1'], ['c', '2']]), fig([['a', '1'], ['b', '1']]), newId)
    expect(ids(result)).toEqual(['a', 'c'])
    expect(result.slides[1]).toMatchObject({ hash: '2', from: 'local' })
  })

  it('adds slides new on either side after their neighbor', () => {
    const base = fig([['a', '1'], ['b', '1']])
    const result = mergeFigure(base, fig([['a', '1'], ['x', '1'], ['b', '1']]), fig([['a', '1'], ['b', '1'], ['y', '1']]), newId)
    expect(ids(result)).toEqual(['a', 'x', 'b', 'y'])
  })

  it('uses this device’s order when it moved slides, otherwise the server’s', () => {
    const base = fig([['a', '1'], ['b', '1'], ['c', '1']])
    const movedHere = mergeFigure(base, fig([['c', '1'], ['a', '1'], ['b', '1']]), fig([['a', '1'], ['b', '1'], ['c', '1']]), newId)
    expect(ids(movedHere)).toEqual(['c', 'a', 'b'])
    const movedThere = mergeFigure(base, fig([['a', '1'], ['b', '1'], ['c', '1']]), fig([['b', '1'], ['a', '1'], ['c', '1']]), newId)
    expect(ids(movedThere)).toEqual(['b', 'a', 'c'])
  })

  it('takes the name and deleted mark from the side that changed them', () => {
    const base = fig([['a', '1']], { name: 'Old' })
    const result = mergeFigure(base, fig([['a', '1']], { name: 'Old', deletedAt: 5 }), fig([['a', '1']], { name: 'New' }), newId)
    expect(result.name).toBe('New')
    expect(result.deletedAt).toBe(5)
  })

  it('treats every difference as a clash when the figure was never synced from here', () => {
    const result = mergeFigure(undefined, fig([['a', 'here']]), fig([['a', 'there']]), () => 'new')
    expect(ids(result)).toEqual(['a', 'new'])
  })
})

describe('mergeFigure ties', () => {
  it('lets this device win a setting both sides changed', () => {
    const base = fig([['a', '1']], { name: 'Old' })
    const result = mergeFigure(base, fig([['a', '1']], { name: 'Here' }), fig([['a', '1']], { name: 'There' }), newId)
    expect(result.name).toBe('Here')
  })

  it('keeps the server’s slides when both sides removed every one', () => {
    const base = fig([['a', '1']])
    const result = mergeFigure(base, fig([]), fig([['a', '1']]), newId)
    expect(ids(result)).toEqual(['a'])
  })
})
