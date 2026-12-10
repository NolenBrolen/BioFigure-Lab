// @vitest-environment jsdom
/*
 * BIO-160: typing over a block's words by double-clicking them, and placing
 * the same thing twice.
 */
import '../test/canvas-stub'

import { FabricText, IText, Point, util, type FabricObject, type Group } from 'fabric'
import { afterEach, describe, expect, it } from 'vitest'

import { AbstractBlock, abstractSettingsOf } from './abstract-block'
import { comparisonOfSpaces, emptyPanel, graphicalAbstract, pathwayCascade, sequenceOfSpaces } from './blocks'
import { FigureCanvas } from './FigureCanvas'
import { LegendBlock, buildLegend, legendMarks } from './legend-block'
import { PanelBlock, bodyOf, settingsOf } from './panel-block'
import { PathwayBlock } from './pathway-block'
import { ScaleBar, buildScaleBar, scaleBarMarks } from './scale-bar'
import { SequenceBlock, sequenceSettingsOf } from './sequence-block'

let figures: FigureCanvas[] = []
const settle = () => new Promise((resolve) => setTimeout(resolve, 20))

afterEach(async () => {
  for (const figure of figures) await figure.dispose()
  figures = []
})

function makeFigure(): FigureCanvas {
  const element = document.createElement('canvas')
  document.body.append(element)
  const figure = new FigureCanvas(element, { width: 1000, height: 800 })
  figures.push(figure)
  return figure
}

const only = <T extends FabricObject>(f: FigureCanvas, kind: abstract new (...args: never[]) => T): T => f.canvas.getObjects().find((object): object is T => object instanceof kind)!

const dblclick = (f: FigureCanvas, target: FabricObject, scenePoint: Point) => f.canvas.fire('mouse:dblclick', { target, scenePoint, e: new MouseEvent('dblclick') } as never)

/** Where a block draws these words, in page coordinates. */
function wordsAt(block: Group, words: string): Point {
  const part = block.getObjects().find((each) => each instanceof FabricText && each.text === words)!
  return util.transformPoint(part.getRelativeCenterPoint(), block.calcTransformMatrix())
}

/** Double-click there, type, and press a key in the field that opens. */
function typeOver(f: FigureCanvas, block: FabricObject, at: Point, typed: string, key = 'Enter'): string {
  f.canvas.discardActiveObject()
  dblclick(f, block, at)
  const field = f.canvas.getActiveObject()
  if (!(field instanceof IText) || !field.isEditing) throw new Error('No text field opened')
  const before = field.text
  field.set({ text: typed })
  field.onKeyDown(new KeyboardEvent('keydown', { key }))
  return before
}

describe("typing over a block's words (BIO-160)", () => {
  it("a double-click on a panel's title opens a field with the title, and Enter keeps what is typed as one undo step", async () => {
    const f = makeFigure()
    f.addBlock(emptyPanel)
    const panel = only(f, PanelBlock)
    expect(typeOver(f, panel, wordsAt(panel, 'Panel'), 'Methods')).toBe('Panel')
    expect(settingsOf(panel).title).toBe('Methods')
    f.undo()
    await settle()
    expect(settingsOf(only(f, PanelBlock)).title).toBe('Panel')
  })

  it('Escape keeps what is typed, as one undo step: panel titles, step labels and legend rows (BIO-179)', async () => {
    const f = makeFigure()
    f.addBlock(emptyPanel)
    const panel = only(f, PanelBlock)
    typeOver(f, panel, wordsAt(panel, 'Panel'), 'Methods', 'Escape')
    expect(settingsOf(panel).title).toBe('Methods')
    f.undo()
    await settle()
    expect(settingsOf(only(f, PanelBlock)).title).toBe('Panel')

    const rows = makeFigure()
    rows.addBlock(sequenceOfSpaces('arrows'))
    const sequence = only(rows, SequenceBlock)
    typeOver(rows, sequence, wordsAt(sequence, 'Step 2'), 'Kinase', 'Escape')
    expect(sequenceSettingsOf(sequence).labels).toEqual(['Step 1', 'Kinase', 'Step 3'])

    const legends = makeFigure()
    legends.addBlock((center) => ({ panel: buildLegend('plain', center), spaces: [] }))
    const legend = only(legends, LegendBlock)
    const mark = legendMarks(legend.legend).marks.find((each) => each.kind === 'text')!
    const corner = legend.getPointByOrigin('left', 'top')
    if (mark.kind !== 'text') throw new Error('no label')
    typeOver(legends, legend, new Point(corner.x + mark.x + 2, corner.y + mark.y), 'Kinase', 'Escape')
    expect(legend.legend.rows[0]!.label).toBe('Kinase')
  })

  it('works on step labels, comparison titles, pathway names and abstract headings', () => {
    const steps = makeFigure()
    steps.addBlock(sequenceOfSpaces('arrows'))
    const sequence = only(steps, SequenceBlock)
    typeOver(steps, sequence, wordsAt(sequence, 'Step 2'), 'Stain')
    expect(sequenceSettingsOf(sequence).labels).toEqual(['Step 1', 'Stain', 'Step 3'])

    const compare = makeFigure()
    compare.addBlock(comparisonOfSpaces('versus'))
    const side = compare.canvas.getObjects().find((object): object is PanelBlock => object instanceof PanelBlock && settingsOf(object).title === 'Treatment')!
    typeOver(compare, side, wordsAt(side, 'Treatment'), 'LPS')
    expect(settingsOf(side).title).toBe('LPS')

    const cascade = makeFigure()
    cascade.addBlock(pathwayCascade('cutout'))
    const pathway = only(cascade, PathwayBlock)
    typeOver(cascade, pathway, wordsAt(pathway, 'Receptor'), 'EGFR')
    expect(sequenceSettingsOf(pathway).labels[1]).toBe('EGFR')

    const summary = makeFigure()
    summary.addBlock(graphicalAbstract('cards'))
    const abstract = only(summary, AbstractBlock)
    const heading = abstractSettingsOf(abstract).headings[0]!
    typeOver(summary, abstract, wordsAt(abstract, heading), 'Question')
    expect(abstractSettingsOf(abstract).headings[0]).toBe('Question')
  })

  it('works on legend labels, and on a scale bar, where a typed length changes the bar', () => {
    const keys = makeFigure()
    keys.addBlock((center) => ({ panel: buildLegend('plain', center), spaces: [] }))
    const legend = only(keys, LegendBlock)
    const mark = legendMarks(legend.legend).marks.find((each) => each.kind === 'text')!
    if (mark.kind !== 'text') throw new Error('no label')
    const corner = legend.getPointByOrigin('left', 'top')
    typeOver(keys, legend, new Point(corner.x + mark.x + 2, corner.y + mark.y), 'Helper T cell')
    expect(legend.legend.rows[0]!.label).toBe('Helper T cell')

    const bars = makeFigure()
    bars.addBlock((center) => ({ panel: buildScaleBar('plain', center), spaces: [] }))
    const bar = only(bars, ScaleBar)
    const label = scaleBarMarks(bar.scaleBar).marks.find((each) => each.kind === 'text')!
    if (label.kind !== 'text') throw new Error('no label')
    const at = bar.getPointByOrigin('left', 'top')
    expect(typeOver(bars, bar, new Point(at.x + label.x, at.y + label.y), '20 um')).toBe('10 µm')
    expect(bar.scaleBar).toMatchObject({ length: 20, unit: 'µm' })
  })
})

describe('placing the same thing twice (BIO-160)', () => {
  it('a second block or icon lands 10 px down and right of the first, not exactly on it', async () => {
    const f = makeFigure()
    for (let i = 0; i < 3; i++) f.addBlock(emptyPanel)
    const boxes = f.canvas.getObjects().filter((object) => object instanceof PanelBlock).map(bodyOf)
    expect(boxes.map((box) => [box.x - boxes[0]!.x, box.y - boxes[0]!.y])).toEqual([[0, 0], [10, 10], [20, 20]])

    const icons = makeFigure()
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><rect x="8" y="8" width="50" height="50"/><rect x="70" y="70" width="50" height="50"/></svg>'
    const first = await icons.addSvg(svg, 'Cell')
    const second = await icons.addSvg(svg, 'Cell')
    expect([second.left - first.left, second.top - first.top]).toEqual([10, 10])
  })
})
