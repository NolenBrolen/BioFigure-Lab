import { Point, type FabricObject } from 'fabric'

import {
  comparisonOfSpaces,
  emptyPanel,
  experimentTimeline,
  figureGrid,
  graphicalAbstract,
  labeledIcon,
  legendBlock,
  panelWithIcons,
  pathwayCascade,
  processOfSpaces,
  scaleBarBlock,
  sequenceOfSpaces,
  wellPlate,
  zoomInset,
  type Block,
} from '../editor/blocks'
import { CalloutInset, CalloutLabels, insetCircle, labelParts, markerCircle, markerOf } from '../editor/callout-block'
import { type ChartData, createChart, parsePasted } from '../editor/chart-model'
import { ContentSpace } from '../editor/content-space'
import { FigureCanvas, idOf } from '../editor/FigureCanvas'
import { IconSpace, resizeIconSpace } from '../editor/icon-space'
import { iconById, loadIconSvg } from '../editor/icon-library'
import type { GridLayoutId } from '../editor/grid-block'
import { GridBlock, inReadingOrder } from '../editor/grid-block'
import { loadStartIcons } from '../editor/legend-block'
import { bodyOf, contentsOf, innerOf, PanelBlock, resizePanel, withDescendants, descendantsOf } from '../editor/panel-block'
import { PathwayBlock } from '../editor/pathway-block'
import { SequenceBlock, orderedSteps } from '../editor/sequence-block'
import { AbstractBlock } from '../editor/abstract-block'
import { ComparisonBlock } from '../editor/comparison-block'
import { plateSize, type PlateCondition, type PlateSettings } from '../editor/well-plate'
import { SpecError, type BlockSpec, type ChartContent } from './figure-spec'

export function chartDataFor(o: ChartContent, size: { width: number; height: number }): ChartData {
  const notData = new Set(['type', 'id', 'name', 'rotation', 'opacity', 'x', 'y', 'cx', 'cy', 'kind', 'errorBars', 'table', 'groups', 'in', 'comment'])
  const base = createChart(o.kind, o.errorBars ?? 'sd', size, o.title ?? '')
  const overrides = Object.fromEntries(Object.entries(o).filter(([key]) => !notData.has(key)))
  const groups = o.groups ?? parsePasted((o.table ?? []).map((row) => row.map((cell) => cell ?? '').join('\t')).join('\n'))
  return { ...base, ...(overrides as Partial<ChartData>), groups, width: size.width, height: size.height }
}

type Rect = { x: number; y: number; width: number; height: number }

const boxOfObject = (object: FabricObject): Rect => {
  const rect = object.getBoundingRect()
  return { x: rect.left, y: rect.top, width: rect.width, height: rect.height }
}

function unionBox(objects: readonly FabricObject[]): Rect {
  const boxes = objects.map(boxOfObject)
  const x = Math.min(...boxes.map((box) => box.x))
  const y = Math.min(...boxes.map((box) => box.y))
  return { x, y, width: Math.max(...boxes.map((box) => box.x + box.width)) - x, height: Math.max(...boxes.map((box) => box.y + box.height)) - y }
}

const spaceBoxOf = (object: FabricObject): Rect => boxOfObject(object)

export type PlacedBlock = { block: FabricObject; contents: { id: string; object: FabricObject }[] }

function select(figure: FigureCanvas, object: FabricObject) {
  figure.canvas.discardActiveObject()
  figure.canvas.setActiveObject(object)
}

const slug = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'condition'

function makerOf(o: BlockSpec, steps: number): (center: { x: number; y: number }, area?: { width: number; height: number }) => Block {
  const style = o.style
  switch (o.kind) {
    case 'panel':
      return o.contents && o.contents.length > 0 ? (center) => panelWithIcons(center, o.contents?.length ?? 1) : emptyPanel
    case 'sequence':
      return sequenceOfSpaces((style ?? 'arrows') as Parameters<typeof sequenceOfSpaces>[0], steps)
    case 'cycle':
      return processOfSpaces((style ?? 'ring') as 'ring' | 'segments' | 'loop')
    case 'branching':
      return processOfSpaces((style ?? 'tree') as 'tree' | 'fan' | 'rows')
    case 'comparison':
      return comparisonOfSpaces(o.variant ?? 'versus')
    case 'grid':
      return figureGrid((o.layout ?? 'grid') as GridLayoutId)
    case 'timeline':
      return experimentTimeline((style ?? 'lanes') as 'lanes' | 'ruler' | 'pins')
    case 'plate':
      return wellPlate((style ?? 'plate') as 'plate' | 'grid' | 'labeled')
    case 'legend':
      return legendBlock((style ?? 'plain') as 'plain' | 'boxed' | 'chips')
    case 'inset':
      return zoomInset((style ?? 'lens') as 'lens' | 'frame' | 'pin')
    case 'labeled-icon':
      return labeledIcon((style ?? 'plain') as 'plain' | 'chips' | 'numbers')
    case 'abstract':
      return graphicalAbstract((style ?? 'cards') as 'cards' | 'chevrons' | 'spotlight')
    case 'pathway':
      return pathwayCascade((style ?? 'cutout') as 'cutout' | 'cards' | 'bands')
    case 'scale-bar':
      return scaleBarBlock((style ?? 'plain') as 'plain' | 'plate' | 'ruler')
  }
}

function wellsOf(where: string, range: string, wells: PlateSettings['wells']): string[] {
  const { rows, cols } = plateSize(wells)
  const [from, to = range] = range.split(':') as [string, string?]
  const cell = (text: string) => ({ row: text.charCodeAt(0) - 65, col: Number(text.slice(1)) })
  const a = cell(from)
  const b = cell(to)
  for (const each of [a, b]) {
    if (each.row < 0 || each.row >= rows || each.col < 1 || each.col > cols) throw new SpecError(`${where}: "${range}" is outside a ${wells}-well plate (rows A to ${String.fromCharCode(64 + rows)}, columns 1 to ${cols})`)
  }
  const names: string[] = []
  for (let row = Math.min(a.row, b.row); row <= Math.max(a.row, b.row); row++) {
    for (let col = Math.min(a.col, b.col); col <= Math.max(a.col, b.col); col++) names.push(`${String.fromCharCode(65 + row)}${col}`)
  }
  return names
}

function fillablesOf(figure: FigureCanvas, block: FabricObject, made: Block): FabricObject[] {
  const objects = figure.canvas.getObjects()
  const held = descendantsOf(block, objects).filter((object): object is IconSpace | ContentSpace => object instanceof IconSpace || object instanceof ContentSpace)
  if (block instanceof SequenceBlock && !(block instanceof AbstractBlock) && !(block instanceof ComparisonBlock)) return orderedSteps(block, held, spaceBoxOf)
  if (block instanceof GridBlock) return inReadingOrder(held, spaceBoxOf)
  const built = [...made.spaces, ...(made.inner ?? []).flatMap((each) => each.objects)]
  return built.filter((object) => (held as FabricObject[]).includes(object))
}

export class BlockBuilder {
  private readonly figure: FigureCanvas

  constructor(figure: FigureCanvas) {
    this.figure = figure
  }

  async place(o: BlockSpec, boxOfPlace: (width: number, height: number) => { left: number; top: number }): Promise<PlacedBlock> {
    const figure = this.figure
    await loadStartIcons()
    const sequenceLike = o.kind === 'sequence' || o.kind === 'cycle' || o.kind === 'branching' || o.kind === 'pathway'
    const wanted = o.steps ?? o.contents?.length ?? (Array.isArray(o.labels) ? o.labels.length : undefined)
    const startSteps = o.kind === 'sequence' ? (typeof wanted === 'number' ? wanted : 3) : 3
    const make = makerOf(o, startSteps)
    let made: Block | undefined
    const area = o.kind === 'grid' && o.width !== undefined && o.height !== undefined ? { width: o.width, height: o.height } : o.kind === 'abstract' && o.width !== undefined ? { width: o.width, height: 0 } : undefined
    figure.addBlock((center) => {
      made = make(center, area)
      return made
    })
    if (!made) throw new SpecError(`The ${o.kind} block could not be placed`)
    const block: FabricObject = made.panel
    const blockOf = made
    const reselect = () => select(figure, block)
    reselect()

    await this.settings(o, block, reselect)
    if (sequenceLike && typeof wanted === 'number') this.countSteps(o, block, wanted, reselect)
    if (o.kind === 'pathway' && (o.roles || o.verbs)) {
      reselect()
      figure.setPathway({ ...(o.roles && { roles: [...o.roles] }), ...(o.verbs && { verbs: [...o.verbs] }) })
    }
    if (o.kind === 'comparison' && (o.width !== undefined || o.height !== undefined)) this.sizeSides(o, block, reselect)
    else if (o.spaceSize !== undefined) this.sizeSpaces(o, block, o.spaceSize, reselect)
    const placed = await this.fill(o, block, blockOf, reselect)
    this.settingsAfter(o, block, reselect)
    this.move(o, block, boxOfPlace)
    figure.canvas.discardActiveObject()
    return { block, contents: placed }
  }

  private async settings(o: BlockSpec, block: FabricObject, reselect: () => void) {
    const figure = this.figure
    const color = o.color
    switch (o.kind) {
      case 'panel': {
        const hasTitle = o.title !== undefined && o.title !== ''
        figure.setPanel({ titleShown: hasTitle, ...(o.title !== undefined && { title: o.title }), ...(o.style !== undefined && { style: o.style as 'bar' }), ...(color && { color }), ...(o.strong !== undefined && { strong: o.strong }), ...(o.padding !== undefined && { padding: o.padding }), ...(o.letter !== undefined && { letter: o.letter }) })
        if ((o.width !== undefined || o.height !== undefined) && block instanceof PanelBlock) resizePanel(block, { width: o.width, height: o.height })
        break
      }
      case 'sequence':
      case 'cycle':
      case 'branching': {
        const labels = o.labels as string[] | undefined
        figure.setSequence({
          ...(color && { color }),
          ...(o.gap !== undefined && { gap: o.gap }),
          ...(o.direction !== undefined && { direction: o.direction }),
          labelsShown: o.labelsShown ?? labels !== undefined,
          ...(labels && { labels: [...labels] }),
          ...(o.kind === 'cycle' && { title: o.title ?? '' }),
        })
        break
      }
      case 'comparison': {
        figure.setComparison({ ...(color && { color }), ...(o.style !== undefined && { look: o.style as 'twin' }), ...(o.between !== undefined && { between: o.between }), ...(o.arrowLabel !== undefined && { arrowLabel: o.arrowLabel }) })
        o.titles?.forEach((title, i) => figure.setComparisonTitle(i, title))
        break
      }
      case 'grid':
        figure.setFigureGrid({ ...(o.gap !== undefined && { gap: o.gap }), ...(o.letters !== undefined && { letters: o.letters }), ...(o.legend !== undefined && { legend: o.legend }) })
        break
      case 'timeline': {
        const kinds = o.kinds?.map((kind) => ({ name: kind.name, marker: kind.marker ?? ('dot' as const) }))
        const names = o.kinds?.map((kind) => kind.name)
        const events = o.events?.map((event) => ({ kind: typeof event.kind === 'string' ? Math.max(0, names?.indexOf(event.kind) ?? 0) : event.kind, day: event.day }))
        figure.setTimeline({
          ...(color && { color }),
          ...(o.length !== undefined && { length: o.length }),
          ...(o.unit !== undefined && { unit: o.unit }),
          ...(o.width !== undefined && { width: o.width }),
          ...(kinds && { kinds }),
          ...(events && { events }),
          ...(o.phases && { phases: o.phases.map((phase) => ({ ...phase })) }),
        })
        break
      }
      case 'plate':
        this.plate(o)
        break
      case 'legend':
        await this.legend(o)
        break
      case 'inset':
        this.inset(o, block)
        break
      case 'labeled-icon': {
        if (color) figure.setLabels({ color })
        const texts = o.labels as string[] | undefined
        if (texts) {
          const count = () => (block instanceof CalloutLabels ? figure.canvas.getObjects().filter((object) => (object as FabricObject & { calloutPart?: unknown }).calloutPart !== undefined && (object as FabricObject & { panelId?: string }).panelId === idOf(block)).length : 0)
          while (count() < texts.length) {
            figure.addCalloutLabel()
            reselect()
          }
          while (count() > texts.length && count() > 1) {
            figure.removeCalloutLabel(count() - 1)
            reselect()
          }
          texts.forEach((text, i) => figure.setCalloutLabel(i, text))
        }
        if (o.labelPoints && block instanceof CalloutLabels) {
          const found = labelParts(block, figure.canvas.getObjects()).labels
          o.labelPoints.forEach((point, i) => {
            const target = found[i]
            if (target) target.calloutPart = { x: point.x, y: point.y }
          })
          reselect()
          figure.setLabels({})
        }
        break
      }
      case 'abstract':
        figure.setAbstract({
          ...(color && { color }),
          ...(o.title !== undefined && { title: o.title }),
          ...(o.headings && { headings: [...o.headings] }),
          ...(o.captions && { captions: [...o.captions] }),
          captionsShown: o.captionsShown ?? o.captions !== undefined,
          ...(o.width !== undefined && { width: o.width }),
        })
        break
      case 'pathway': {
        const labels = o.labels as string[] | undefined
        figure.setPathway({
          ...(color && { color }),
          ...(o.width !== undefined && { width: o.width }),
          ...(o.spread !== undefined && { spread: o.spread }),
          ...(o.ligand !== undefined && { ligand: o.ligand }),
          ...(o.nuclear !== undefined && { nuclear: o.nuclear }),
          ...(o.roles && { roles: [...o.roles] }),
          ...(o.verbs && { verbs: [...o.verbs] }),
        })
        reselect()
        if (labels) figure.setSequence({ labels: [...labels] })
        break
      }
      case 'scale-bar':
        figure.setScaleBar({
          ...(color && { color }),
          ...(o.length !== undefined && { length: o.length }),
          ...(o.unit !== undefined && { unit: o.unit as 'µm' }),
          ...(o.scale !== undefined && { scale: o.scale }),
          ...(o.label !== undefined && { label: o.label }),
          ...(o.thick !== undefined && { thick: o.thick }),
          ...(o.size !== undefined && { size: o.size }),
          ...(o.midTick !== undefined && { midTick: o.midTick }),
        })
        break
    }
  }

  private plate(o: BlockSpec) {
    const figure = this.figure
    if (o.wells !== undefined) figure.setPlate({ wells: o.wells })
    const settings = (figure.canvas.getActiveObject() as unknown as { plate: PlateSettings }).plate
    const conditions: PlateCondition[] | undefined = o.conditions?.map((condition, i) => ({
      id: condition.id ?? `${slug(condition.name)}-${i}`,
      name: condition.name,
      color: condition.color ?? settings.conditions[i]?.color ?? '#71717a',
      short: condition.short ?? String(i + 1),
    }))
    const known = conditions ?? settings.conditions
    let map: Record<string, string> | undefined = conditions ? {} : undefined
    for (const [i, paint] of (o.paint ?? []).entries()) {
      const condition = known.find((each) => each.id === paint.condition || each.name === paint.condition)
      if (!condition) throw new SpecError(`paint[${i}]: the plate has no condition "${paint.condition}"`)
      map ??= { ...settings.map }
      for (const range of paint.wells) for (const well of wellsOf(`paint[${i}]`, range, o.wells ?? settings.wells)) map[well] = condition.id
    }
    figure.setPlate({
      ...(o.labels !== undefined && { labels: o.labels as boolean }),
      ...(o.legend !== undefined && { legend: o.legend }),
      ...(o.pitch !== undefined && { pitch: o.pitch }),
      ...(conditions && { conditions }),
      ...(map && { map }),
    })
  }

  private async legend(o: BlockSpec) {
    const figure = this.figure
    const legend = figure.canvas.getActiveObject() as unknown as { legend: { rows: { id: string }[] } }
    const old = legend.legend.rows.map((row) => row.id)
    figure.setLegend({ ...(o.color && { color: o.color }), ...(o.layout !== undefined && { layout: o.layout as 'down' | 'across' }), ...(o.title !== undefined && { title: o.title }), ...(o.size !== undefined && { size: o.size }) })
    if (o.rows) {
      for (const row of o.rows) {
        const id = figure.addLegendRow(row.icon !== undefined ? 'icon' : 'swatch')
        if (!id) throw new SpecError('A legend row could not be added')
        const svg = row.icon !== undefined ? await loadIconSvg(row.icon) : undefined
        if (row.icon !== undefined && svg === undefined) throw new SpecError(`legend: unknown icon "${row.icon}": it is not in the icon library`)
        figure.updateLegendRow(id, { label: row.label, ...(row.color !== undefined && { color: row.color }), ...(row.icon !== undefined && { kind: 'icon' as const, iconId: row.icon, svg }) })
      }
      for (const id of old) figure.removeLegendRow(id)
    }
  }

  private inset(o: BlockSpec, block: FabricObject) {
    const figure = this.figure
    const caption = o.caption
    figure.setInset({ ...(o.color && { color: o.color }), ...(o.shows !== undefined && { shows: o.shows }), ...(o.tag !== undefined && { tag: o.tag }), ...(caption !== undefined && { caption, captionShown: caption !== '' }) })
    if (o.insetSize !== undefined || o.markerSize !== undefined) figure.setInsetSizes({ ...(o.insetSize !== undefined && { inset: o.insetSize }), ...(o.markerSize !== undefined && { marker: o.markerSize }) })
    if (!(block instanceof CalloutInset)) return
    const marker = markerOf(block, figure.canvas.getObjects())
    if (o.insetAt) {
      const now = insetCircle(block).center
      this.shift(withDescendants([block], figure.canvas.getObjects()).filter((object) => object !== marker), o.insetAt.x - now.x, o.insetAt.y - now.y)
    }
    if (o.markerAt && marker) {
      const now = markerCircle(marker).center
      this.shift([marker], o.markerAt.x - now.x, o.markerAt.y - now.y)
    }
    select(figure, block)
    figure.setInset({})
  }

  private settingsAfter(o: BlockSpec, block: FabricObject, reselect: () => void) {
    if (o.kind === 'inset' && block instanceof CalloutInset) {
      reselect()
      this.figure.setInset({})
    }
  }

  private countSteps(o: BlockSpec, block: FabricObject, want: number, reselect: () => void) {
    const figure = this.figure
    if (!(block instanceof SequenceBlock) || block instanceof AbstractBlock) return
    const count = () => descendantsOf(block, figure.canvas.getObjects()).filter((object) => object instanceof IconSpace).length
    let guard = 0
    while (count() < want && guard++ < 20) {
      reselect()
      const before = count()
      figure.addStep()
      if (count() === before) throw new SpecError(`A ${o.kind} block takes at most ${before} steps`)
    }
    while (count() > want && guard++ < 40) {
      reselect()
      const before = count()
      figure.removeStep(before - 1)
      if (count() === before) throw new SpecError(`A ${o.kind} block keeps at least ${before} steps`)
    }
    if (o.labels) {
      reselect()
      figure.setSequence({ labels: [...(o.labels as string[])] })
    }
  }

  private sizeSpaces(o: BlockSpec, block: FabricObject, size: number, reselect: () => void) {
    const figure = this.figure
    const spaces = descendantsOf(block, figure.canvas.getObjects()).filter((object): object is IconSpace => object instanceof IconSpace)
    for (const space of spaces) {
      const middle = space.getCenterPoint()
      resizeIconSpace(space, { width: size, height: size })
      space.setPositionByOrigin(middle, 'center', 'center')
      space.setCoords()
    }
    reselect()
    if (block instanceof PathwayBlock) figure.setPathway({})
    else if (o.kind === 'labeled-icon') figure.setLabels({})
    else if (o.kind === 'comparison') figure.setComparison({})
    else figure.setSequence({})
  }

  private sizeSides(o: BlockSpec, block: FabricObject, reselect: () => void) {
    const figure = this.figure
    const objects = figure.canvas.getObjects()
    for (const side of contentsOf(block, objects).filter((object): object is PanelBlock => object instanceof PanelBlock)) {
      resizePanel(side, { width: o.width, height: o.height })
      const room = innerOf(side)
      const space = descendantsOf(side, objects).find((object): object is IconSpace => object instanceof IconSpace)
      if (!space) continue
      const edge = o.spaceSize ?? Math.min(room.width, room.height)
      resizeIconSpace(space, { width: edge, height: edge })
      space.setPositionByOrigin(new Point(room.x + room.width / 2, room.y + room.height / 2), 'center', 'center')
      space.setCoords()
    }
    reselect()
    figure.setComparison({})
  }

  private async fill(o: BlockSpec, block: FabricObject, made: Block, reselect: () => void): Promise<{ id: string; object: FabricObject }[]> {
    const figure = this.figure
    const contents = o.contents
    const done: { id: string; object: FabricObject }[] = []
    if (!contents || contents.length === 0) return done
    const spaces = fillablesOf(figure, block, made)
    if (contents.length > spaces.length) throw new SpecError(`A ${o.kind} block has ${spaces.length} space${spaces.length === 1 ? '' : 's'} to fill, but "contents" has ${contents.length} items`)
    for (const [i, content] of contents.entries()) {
      const space = spaces[i]
      if (content === null || !space) continue
      const item = typeof content === 'string' ? { icon: content } : content
      if ('chart' in item) {
        if (!(space instanceof ContentSpace)) throw new SpecError(`${o.kind} block: contents[${i}] is a chart, but space ${i + 1} is an icon space`)
        select(figure, space)
        const chart = figure.fillChartSpace(item.chart.kind, (base) => chartDataFor(item.chart, { width: base.width, height: base.height }))
        if (!chart) throw new SpecError(`${o.kind} block: contents[${i}]: the chart space could not be filled`)
        if (item.name) Object.assign(chart, { name: item.name })
        if (item.id) done.push({ id: item.id, object: chart })
      } else {
        if (!(space instanceof IconSpace)) throw new SpecError(`${o.kind} block: contents[${i}] is an icon, but space ${i + 1} is a chart space`)
        const svg = await loadIconSvg(item.icon)
        if (svg === undefined) throw new SpecError(`${o.kind} block: contents[${i}]: unknown icon "${item.icon}": it is not in the icon library`)
        select(figure, space)
        const card = await figure.addSvg(svg, item.name ?? iconById(item.icon)?.name ?? item.icon, undefined, 74, item.icon)
        if (item.name) Object.assign(card, { name: item.name })
        if (item.color !== undefined) {
          select(figure, card)
          figure.change({ fill: item.color })
        }
        if (item.id) done.push({ id: item.id, object: card })
      }
    }
    reselect()
    return done
  }

  private shift(objects: readonly FabricObject[], dx: number, dy: number) {
    if (Math.abs(dx) < 1e-6 && Math.abs(dy) < 1e-6) return
    for (const object of objects) {
      object.set({ left: object.left + dx, top: object.top + dy })
      object.setCoords()
    }
  }

  private move(o: BlockSpec, block: FabricObject, boxOfPlace: (width: number, height: number) => { left: number; top: number }) {
    if ([o.x, o.y, o.cx, o.cy].every((value) => value === undefined)) return
    const objects = this.figure.canvas.getObjects()
    const all = withDescendants([block], objects)
    const box = o.kind === 'panel' && block instanceof PanelBlock ? bodyOf(block) : unionBox(all)
    const { left, top } = boxOfPlace(box.width, box.height)
    this.shift(all, left - box.x, top - box.y)
    this.figure.canvas.requestRenderAll()
  }
}
