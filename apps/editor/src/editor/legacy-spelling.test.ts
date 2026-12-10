import { describe, expect, it } from 'vitest'
import { americanize, parseAmerican } from './legacy-spelling'
import { matchesSearch } from './search'

describe('figures saved with British spelling (BIO-26)', () => {
  it('renames old field names on icons, charts and blocks, however deep', () => {
    const old = {
      objects: [
        { type: 'group', iconId: 'animals/mouse-side-agouti-grey', colourMode: 'grey', baseColours: [{ fill: '#888888', stroke: null }] },
        { type: 'chart', chart: { colourBy: 'group', colouredBrackets: true, heatmap: { colourBar: true, scale: 'greys' } } },
        { type: 'group', objects: [{ type: 'rect', labelledIconColour: '#ff0000', textColour: '#000000' }] },
      ],
    }
    expect(americanize(old)).toEqual({
      objects: [
        { type: 'group', iconId: 'animals/mouse-side-agouti-gray', colorMode: 'gray', baseColors: [{ fill: '#888888', stroke: null }] },
        { type: 'chart', chart: { colorBy: 'group', coloredBrackets: true, heatmap: { colorBar: true, scale: 'grays' } } },
        { type: 'group', objects: [{ type: 'rect', labeledIconColor: '#ff0000', textColor: '#000000' }] },
      ],
    })
  })

  it('points old icon names at the renamed icons', () => {
    const icons = ['animals/mouse-tumour-top-agouti-grey-pencil-shaded', 'cells/muscle-fibre-bundle-simple-flat', 'equipment/micropipette-2']
    expect(icons.map((iconId) => (americanize({ iconId }) as { iconId: string }).iconId)).toEqual([
      'animals/mouse-tumor-top-agouti-gray-pencil-shaded',
      'cells/muscle-fiber-bundle-simple-flat',
      'equipment/micropipette-2',
    ])
  })

  it('turns old choices such as centre alignment and the labelled plate into the new ones', () => {
    expect(americanize({ align: 'centre', look: 'labelled', style: 'plate-labelled', status: 'cancelled' })).toEqual({ align: 'center', look: 'labeled', style: 'plate-labeled', status: 'canceled' })
  })

  it('leaves what people typed as they typed it', () => {
    const typed = { text: 'grey', name: 'colour', xTitle: 'centre', groups: [{ name: 'Grey mice', values: [1, 2] }], cells: [['grey', 'Colour']], fill: 'grey' }
    expect(americanize(typed)).toEqual({ ...typed, fill: 'gray' })
  })

  it('keeps the new value when a figure holds both spellings of a field', () => {
    expect(americanize({ colour: '#111111', color: '#222222' })).toEqual({ color: '#222222' })
  })

  it('reads a figure in the new spelling unchanged', () => {
    const state = JSON.stringify({ objects: [{ type: 'group', iconId: 'animals/mouse-side-gray', colorMode: 'gray', text: 'Grey' }] })
    expect(parseAmerican(state)).toEqual(JSON.parse(state))
  })

  it('finds American-spelled icons when someone types the British spelling, and British names as typed', () => {
    expect(matchesSearch('grey mouse', ['Mouse, side', 'gray', 'rodent'])).toBe(true)
    expect(matchesSearch('tumour', ['Mouse with tumor, top'])).toBe(true)
    expect(matchesSearch('colour', ['Color wheel'])).toBe(true)
    expect(matchesSearch('grey', ['Grey mice study'])).toBe(true)
    expect(matchesSearch('grey', ['Green cell'])).toBe(false)
  })
})
