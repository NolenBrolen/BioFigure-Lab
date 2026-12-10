import { describe, expect, it } from 'vitest'

import { pageMm, parseMarkup, parseSpec } from './figure-spec'

describe('text markup', () => {
  it('turns Ca^{2+} and H_{2}O into script runs, not look-alike characters', () => {
    expect(parseMarkup('Ca^{2+} and H_{2}O')).toEqual([
      { text: 'Ca' },
      { text: '2+', script: 'super' },
      { text: ' and H' },
      { text: '2', script: 'sub' },
      { text: 'O' },
    ])
  })

  it('marks italic and bold, and lets a backslash keep a plain asterisk', () => {
    expect(parseMarkup('*TP53* **up** \\*')).toEqual([{ text: 'TP53', italic: true }, { text: ' ' }, { text: 'up', bold: true }, { text: ' *' }])
  })

  it('lets a script take the italic around it, and complains about an unclosed mark', () => {
    expect(parseMarkup('*p^{53}*')).toEqual([{ text: 'p', italic: true }, { text: '53', italic: true, script: 'super' }])
    expect(() => parseMarkup('*p')).toThrow(/never closed/)
    expect(() => parseMarkup('Ca^{2+')).toThrow(/never closed/)
  })
})

describe('spec checks', () => {
  const box = { type: 'shape', kind: 'rounded', x: 0, y: 0, width: 10, height: 10 }

  it('names the object and suggests the right key for a typo', () => {
    expect(() => parseSpec({ name: 'a', objects: [{ ...box, id: 'one', fil: '#fff' }] })).toThrow(/objects\[0\] "one".*"fil".*"fill"/)
  })

  it('rejects an arrow pointing at an id that does not exist', () => {
    expect(() => parseSpec({ name: 'a', objects: [{ ...box, id: 'one' }, { type: 'arrow', from: 'one', to: 'tow' }] })).toThrow(/no object has that id.*"two"|no object has that id/)
  })

  it('knows the page presets in mm', () => {
    expect(pageMm('double')).toEqual({ width: 174, height: 120 })
    expect(pageMm({ preset: 'single', height: 90 })).toEqual({ width: 85, height: 90 })
    expect(() => pageMm('huge')).toThrow(/unknown preset/)
  })
})

describe('block checks', () => {
  const place = { x: 10, y: 10 }

  it('names the block and its kind, and says when a key belongs to another kind', () => {
    expect(() => parseSpec({ name: 'a', objects: [{ type: 'block', kind: 'sequence', id: 's', ...place, gapp: 5 }] })).toThrow(/objects\[0\] "s" \(block sequence\).*"gapp".*did you mean "gap"/)
    expect(() => parseSpec({ name: 'a', objects: [{ type: 'block', kind: 'panel', ...place, direction: 'down' }] })).toThrow(/"direction" does not apply to a panel block.*sequence/)
    expect(() => parseSpec({ name: 'a', objects: [{ type: 'block', kind: 'sequnce', ...place }] })).toThrow(/"kind" is "sequnce".*did you mean "sequence"/)
  })

  it('checks styles, contents and the timeline events of a block', () => {
    expect(() => parseSpec({ name: 'a', objects: [{ type: 'block', kind: 'cycle', style: 'cards', ...place }] })).toThrow(/"style" is "cards"; use one of: ring, segments, loop/)
    expect(() => parseSpec({ name: 'a', objects: [{ type: 'block', kind: 'sequence', ...place, contents: ['cells/t-cell-simple-flat', { chart: { kind: 'bar' } }] }] })).toThrow(/contents\[1\].chart: give the data/)
    expect(() => parseSpec({ name: 'a', objects: [{ type: 'block', kind: 'timeline', ...place, kinds: [{ name: 'Dosing' }], events: [{ kind: 'Dosin', day: 1 }] }] })).toThrow(/events\[0\] names the kind "Dosin".*did you mean "Dosing"/)
  })

  it('lets arrows point at a block and at what it holds, and `in` name only an earlier panel', () => {
    const spec = parseSpec({
      name: 'a',
      objects: [
        { type: 'block', kind: 'sequence', id: 'seq', ...place, contents: [{ icon: 'cells/t-cell-simple-flat', id: 'first' }] },
        { type: 'arrow', from: 'seq', to: 'first' },
      ],
    })
    expect(spec.objects).toHaveLength(2)
    expect(() => parseSpec({ name: 'a', objects: [{ type: 'text', in: 'later', ...place, text: 'x' }, { type: 'block', kind: 'panel', id: 'later', ...place }] })).toThrow(/"in" is "later", but no panel block/)
  })
})
