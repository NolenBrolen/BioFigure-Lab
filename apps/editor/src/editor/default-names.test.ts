// @vitest-environment jsdom
import '../test/canvas-stub'

import { setLanguage } from '@biofigure-lab/i18n'
import { afterEach, describe, expect, it } from 'vitest'

import { createChart } from './chart-model'
import { buildIconSpace } from './icon-space'
import { FigureCanvas, type CanvasState } from './FigureCanvas'
import { defaultName } from './storage'

let figures: FigureCanvas[] = []

afterEach(async () => {
  await setLanguage('en')
  for (const figure of figures) await figure.dispose()
  figures = []
})

function layerNames(figure: FigureCanvas): string[] {
  let state: CanvasState | undefined
  figure.subscribe((next) => (state = next))()
  return state!.layers.map((layer) => layer.name)
}

describe('names the app gives things when they are created', () => {
  it('follow the chosen language for a new object, a stored name stays as it was saved, and text on the figure stays English', async () => {
    const element = document.createElement('canvas')
    document.body.append(element)
    const figure = new FigureCanvas(element, { width: 1000, height: 800 })
    figures.push(figure)

    figure.addShape({ kind: 'rectangle', left: 10, top: 10, width: 50, height: 40, fill: '#ffffff', stroke: '#000000', strokeWidth: 1 })
    expect(layerNames(figure)).toEqual(['Rectangle'])

    // A name given to a new object comes from the language at that moment.
    await setLanguage('en-XA')
    const space = buildIconSpace({ x: 0, y: 0 })
    const pseudoName = (space as unknown as { name: string }).name
    expect(pseudoName).not.toBe('Empty icon space')
    expect(defaultName()).not.toBe('Untitled figure')
    // A kind's name with no stored name is a label: it follows the language too.
    expect(layerNames(figure)).not.toEqual(['Rectangle'])

    // Back to English: the name stored on the object is what it was when made.
    await setLanguage('en')
    expect((space as unknown as { name: string }).name).toBe(pseudoName)
    expect(defaultName()).toBe('Untitled figure')

    // Text drawn on the figure stays English in any language.
    await setLanguage('en-XA')
    expect(createChart('bar', 'sd').groups.map((group) => group.name)).toEqual(['Control', 'Drug A', 'Drug B'])
  })
})
