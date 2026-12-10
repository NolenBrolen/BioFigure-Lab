// @vitest-environment jsdom
import '../test/canvas-stub'

import { FabricText, Textbox, type FabricObject } from 'fabric'
import { afterEach, describe, expect, it } from 'vitest'

import { wrappedText } from './abstract-block'
import { emptyPanel, legendBlock, pathwayCascade, sequenceOfSpaces } from './blocks'
import { FigureCanvas } from './FigureCanvas'
import { fitInto } from './icon-text'
import { legendMarks, legendMarksSvg, type LegendBlock } from './legend-block'
import { PathwayBlock, pathwaySettingsOf, withStepAt, withoutSteps, DEFAULT_PATHWAY } from './pathway-block'
import { settingsOf } from './panel-block'
import { filterRunsIn, insertRunsIn, scriptText, setRunsIn, trimmedRuns, type ScriptRun } from './script-text'
import { SequenceBlock, sequenceSettingsOf } from './sequence-block'
import { SCRIPT_SCALE, SCRIPT_SHIFT } from '@biofigure-lab/ui/lib/script-runs'

const sup = (start: number, end: number): ScriptRun => ({ start, end, style: { script: 'super' } })
const sub = (start: number, end: number): ScriptRun => ({ start, end, style: { script: 'sub' } })

let figures: FigureCanvas[] = []
afterEach(async () => {
  for (const figure of figures) await figure.dispose()
  figures = []
})

function open(saved?: string): FigureCanvas {
  const element = document.createElement('canvas')
  document.body.append(element)
  const figure = new FigureCanvas(element, { width: 1000, height: 1000 }, saved)
  figures.push(figure)
  return figure
}

const settle = () => new Promise((resolve) => setTimeout(resolve))

/** The text part with this text, anywhere in a block. */
const textIn = (block: FabricObject & { getObjects(): FabricObject[] }, text: string) => block.getObjects().find((part): part is FabricText => part instanceof FabricText && part.text === text)

describe('sub- and superscript in block text: the drawing helper', () => {
  it('gives the characters in the runs the Text tool size and shift, and the rest nothing', () => {
    const text = scriptText('Ca2+', [sup(2, 4)], { fontSize: 10 })
    expect(text.styles[0]?.[0]).toBeUndefined()
    expect(text.styles[0]?.[1]).toBeUndefined()
    for (const at of [2, 3]) expect(text.styles[0]?.[at]).toMatchObject({ fontSize: 10 * SCRIPT_SCALE, deltaY: 10 * SCRIPT_SHIFT.super, script: 'super' })
    expect(scriptText('IP3', [sub(2, 3)], { fontSize: 20 }).styles[0]?.[2]).toMatchObject({ fontSize: 20 * SCRIPT_SCALE, deltaY: 20 * SCRIPT_SHIFT.sub })
  })

  it('makes plain text exactly as before, and ignores runs that reach past a shorter text', () => {
    expect(scriptText('Ca', undefined, { fontSize: 10 }).styles).toEqual(new FabricText('Ca', { fontSize: 10 }).styles)
    expect(scriptText('Ca', [], { fontSize: 10 }).styles).toEqual({})
    const short = scriptText('Ca', [sup(1, 9), sup(5, 6)], { fontSize: 10 })
    expect(Object.keys(short.styles[0] ?? {})).toEqual(['1'])
  })

  it('keeps the runs of a trimmed text on the same letters', () => {
    expect(trimmedRuns('  Ca2+', [sup(4, 6)])).toEqual([sup(2, 4)])
    expect(trimmedRuns('Ca2+', [sup(2, 4)])).toEqual([sup(2, 4)])
  })

  it('moves the runs of a list with their texts', () => {
    const list = setRunsIn(undefined, 2, [sub(1, 2)])
    expect(list).toEqual([null, null, [sub(1, 2)]])
    expect(insertRunsIn(list, 1)).toEqual([null, null, null, [sub(1, 2)]])
    expect(filterRunsIn(list, (i) => i === 0)).toEqual([null, [sub(1, 2)]])
    expect(filterRunsIn(list, (i) => i === 2)).toBeUndefined()
    expect(setRunsIn(list, 2, undefined)).toBeUndefined()
  })

  it('wraps a styled text without losing which words are sub- or superscript', () => {
    const wrapped = wrappedText('cell Ca2+ level', { size: 12, weight: 400, color: '#000' }, 40, [sup(7, 9)])
    const lines = wrapped?.text.split('\n') ?? []
    const row = lines.findIndex((line) => line.includes('Ca2+'))
    expect(Object.keys(wrapped?.styles[row] ?? {})).toHaveLength(2)
    expect(wrapped?.styles[row]?.[lines[row]!.indexOf('2')]).toMatchObject({ script: 'super' })
  })

  it('draws a bottle label with the script sizes following the size the text is fitted to', () => {
    const box = new Textbox('CO2', { fontSize: 20, width: 100 })
    fitInto(box, 100, 12, 3, [sub(2, 3)])
    expect(box.styles[0]?.[2]?.fontSize).toBeCloseTo(box.fontSize * SCRIPT_SCALE, 5)
  })
})

describe('sub- and superscript in blocks', () => {
  it('a pathway step keeps its superscript through adding and removing steps, and saving', async () => {
    const f = open()
    f.addBlock(pathwayCascade('cutout'))
    const pathway = () => f.canvas.getObjects().find((object): object is PathwayBlock => object instanceof PathwayBlock)!
    // The target gene (the last step) is named "Ca2+" with the 2+ raised.
    f.setPathwayStep(4, { name: 'Ca2+', nameRuns: [sup(2, 4)], role: 'IP3', roleRuns: [sub(2, 3)] })
    expect(textIn(pathway(), 'Ca2+')?.styles[0]?.[3]).toMatchObject({ script: 'super', fontSize: 11.5 * SCRIPT_SCALE })
    expect(textIn(pathway(), 'IP3')?.styles[0]?.[2]).toMatchObject({ script: 'sub' })

    // A step added above the nucleus pushes the gene (and its runs) one place down.
    f.addStep()
    expect(sequenceSettingsOf(pathway()).labels.at(5)).toBe('Ca2+')
    expect(sequenceSettingsOf(pathway()).labelStyles).toEqual([null, null, null, null, null, [sup(2, 4)]])
    expect(pathwaySettingsOf(pathway()).roleStyles).toEqual([null, null, null, null, null, [sub(2, 3)]])
    expect(textIn(pathway(), 'Ca2+')?.styles[0]?.[2]).toMatchObject({ script: 'super' })

    // Taking that step away again brings them back.
    expect(f.removeStep(4)).toBe(true)
    expect(sequenceSettingsOf(pathway()).labelStyles).toEqual([null, null, null, null, [sup(2, 4)]])
    expect(pathwaySettingsOf(pathway()).roleStyles).toEqual([null, null, null, null, [sub(2, 3)]])

    const reopened = open(f.serialize())
    await settle()
    const block = reopened.canvas.getObjects().find((object): object is PathwayBlock => object instanceof PathwayBlock)!
    expect(sequenceSettingsOf(block).labelStyles).toEqual([null, null, null, null, [sup(2, 4)]])
    expect(textIn(block, 'Ca2+')?.styles[0]?.[3]).toMatchObject({ script: 'super' })
  })

  it('moves the runs with the steps in the pathway settings helpers', () => {
    const settings = { ...DEFAULT_PATHWAY, roles: ['', 'Kinase'], verbs: [], roleStyles: [null, [sub(0, 1)]] }
    const added = withStepAt(settings, ['A', 'B'], 1, 2, [null, [sup(0, 1)]])
    expect(added.nameStyles).toEqual([null, null, [sup(0, 1)]])
    expect(added.pathway.roleStyles).toEqual([null, null, [sub(0, 1)]])
    expect(withoutSteps(added.pathway, 3, new Set([1])).roleStyles).toEqual([null, [sub(0, 1)]])
    expect(withoutSteps({ ...settings, roleStyles: undefined }, 2, new Set([1])).roleStyles).toBeUndefined()
  })

  it('a sequence label follows its step when a step before it is taken away', () => {
    const f = open()
    f.addBlock(sequenceOfSpaces('arrows', 3))
    f.setStepLabel(2, 'IP3', [sub(2, 3)])
    const sequence = () => f.canvas.getObjects().find((object): object is SequenceBlock => object instanceof SequenceBlock)!
    expect(sequenceSettingsOf(sequence()).labelStyles).toEqual([null, null, [sub(2, 3)]])
    expect(f.removeStep(0)).toBe(true)
    expect(sequenceSettingsOf(sequence()).labels).toContain('IP3')
    expect(sequenceSettingsOf(sequence()).labelStyles).toEqual([null, [sub(2, 3)]])
    expect(textIn(sequence(), 'IP3')?.styles[0]?.[2]).toMatchObject({ script: 'sub' })
    // Typing the label again as plain text clears the runs.
    f.setStepLabel(1, 'IP3')
    expect(sequenceSettingsOf(sequence()).labelStyles).toBeUndefined()
  })

  it('a block with no styled text is saved and drawn as before', async () => {
    const f = open()
    f.addBlock(pathwayCascade('cards'))
    f.addBlock(emptyPanel)
    const saved = f.serialize()
    expect(saved).not.toMatch(/Styles"/)
    const reopened = open(saved)
    await settle()
    const drawn = (figure: FigureCanvas) => figure.canvas.getObjects().flatMap((object) => ('getObjects' in object ? (object as { getObjects(): FabricObject[] }).getObjects() : [])).filter((part): part is FabricText => part instanceof FabricText)
    expect(drawn(reopened).map((part) => part.text)).toEqual(drawn(f).map((part) => part.text))
    expect(drawn(reopened).every((part) => Object.keys(part.styles).length === 0)).toBe(true)
  })

  it('a panel title keeps its subscript, also in capitals, and in the plain shapes Detach leaves', () => {
    const f = open()
    f.addBlock(emptyPanel)
    f.setPanel({ title: 'ip3', titleStyles: [sub(2, 3)] })
    const panel = () => f.canvas.getActiveObject() as unknown as FabricObject & { getObjects(): FabricObject[] }
    expect(settingsOf(panel() as never).titleStyles).toEqual([sub(2, 3)])
    expect(textIn(panel(), 'ip3')?.styles[0]?.[2]).toMatchObject({ script: 'sub' })
    f.setPanel({ style: 'stripe' })
    expect(textIn(panel(), 'IP3')?.styles[0]?.[2]).toMatchObject({ script: 'sub' })
    expect(f.detachPanel()).toBe(true)
    const title = f.canvas.getObjects().find((object) => (object as { text?: string }).text === 'IP3') as unknown as { styles: Record<number, Record<number, unknown>> }
    expect(title.styles[0]?.[2]).toMatchObject({ script: 'sub' })
  })

  it('a legend row label is drawn with its superscript, also in the exported SVG', () => {
    const f = open()
    f.addBlock(legendBlock('plain'))
    const legend = f.canvas.getActiveObject() as LegendBlock
    const row = legend.legend.rows[0]!
    f.updateLegendRow(row.id, { label: 'Ca2+', labelStyles: [sup(2, 4)] })
    const mark = legendMarks(legend.legend).marks.find((each) => each.kind === 'text' && each.text === 'Ca2+')
    expect(mark).toMatchObject({ runs: [sup(2, 4)] })
    const svg = legendMarksSvg(legendMarks(legend.legend).marks)
    expect(svg).toMatch(/<tspan y="[\d.]+" font-size="[\d.]+" dy="-[\d.]+">2\+<\/tspan>/)
    // A row without runs draws as a single text.
    expect(svg).toContain('>B cell</text>')
  })

  it('exports a block text with a superscript as a smaller tspan raised off the line', () => {
    const f = open()
    f.addBlock(pathwayCascade('cutout'))
    f.setPathwayStep(2, { name: 'Ca2+', nameRuns: [sup(2, 4)] })
    const pathway = f.canvas.getObjects().find((object): object is PathwayBlock => object instanceof PathwayBlock)!
    const svg = textIn(pathway, 'Ca2+')!.toSVG()
    // The 2+ is its own tspan: smaller than the 11.5 px name, and moved up (a negative dy), the form the PDF and SVG export outline.
    const run = /<tspan[^>]*dy="(-[\d.]+)"[^>]*style="font-size: ([\d.]+)px[^"]*"[^>]*>2\+<\/tspan>/.exec(svg)
    expect(run).not.toBeNull()
    expect(Number(run![2])).toBeLessThan(11.5)
    expect(svg).toMatch(/<tspan[^>]*>Ca<\/tspan>/)
  })
})
