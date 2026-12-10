import type { FabricObject } from 'fabric'

import { buildAbstract, type AbstractLook } from './abstract-block'
import { buildLabeledIcon, buildZoomInset, type CalloutInset, type CalloutLabels, type InsetLook, type LabelLook } from './callout-block'
import { buildComparison, type ComparisonKind } from './comparison-block'
import { buildGrid, gridLayout, type GridLayoutId } from './grid-block'
import { IconSpace, NEW_SPACE_SIZE, buildIconSpace, spaceBox } from './icon-space'
import { DEFAULT_PANEL, NEW_PANEL_SIZE, PanelBlock, buildPanel, innerOf } from './panel-block'
import { familyOf, type BranchLook, type CycleLook } from './process-looks'
import { LegendBlock, buildLegend, type LegendLook } from './legend-block'
import { ScaleBar, buildScaleBar, type ScaleBarLook } from './scale-bar'
import { buildPathway, type PathwayLook } from './pathway-block'
import { WellPlate, buildPlate, type PlateLook } from './well-plate'
import { DEFAULT_SEQUENCE, LOOK_GAP, SequenceBlock, buildSequence, sequenceBox, type SequenceLook } from './sequence-block'
import { DEFAULT_TIMELINE, TimelineBlock, buildTimeline, type TimelineStyle } from './timeline-block'

export type Block = { panel: PanelBlock | SequenceBlock | TimelineBlock | WellPlate | LegendBlock | ScaleBar | CalloutInset | CalloutLabels; spaces: FabricObject[]; inner?: { holder: FabricObject; objects: FabricObject[] }[] }

export const comparisonOfSpaces =
  (kind: ComparisonKind) =>
  (center: { x: number; y: number }): Block => {
    const { comparison, sides, spaces } = buildComparison(kind, center)
    return { panel: comparison, spaces: sides, inner: sides.map((side, i) => ({ holder: side, objects: spaces.at(i) ?? [] })) }
  }

export const figureGrid =
  (layout: GridLayoutId) =>
  (center: { x: number; y: number }, area?: { width: number; height: number }): Block =>
    buildGrid(layout, center, {}, area)

const CARD = { view: { width: 120, height: 80 }, margin: 4, gap: 5, blue: '#0072b2', fill: '#f0f6fc', chart: '#7fb3d8' }

export function figureGridSvg(id: GridLayoutId): string {
  const layout = gridLayout(id)
  const { view, margin, gap } = CARD
  const cw = (view.width - 2 * margin - gap * (layout.cols - 1)) / layout.cols
  const ch = (view.height - 2 * margin - gap * (layout.rows - 1)) / layout.rows
  const slots = layout.cells.map((cell) => {
    const x = margin + cell.col * (cw + gap)
    const y = margin + cell.row * (ch + gap)
    const w = cw * (cell.cols ?? 1) + gap * ((cell.cols ?? 1) - 1)
    const h = ch * (cell.rows ?? 1) + gap * ((cell.rows ?? 1) - 1)
    const s = Math.min(w, h) * 0.38
    const cx = x + w / 2
    const cy = y + h / 2
    const left = cx - s / 2
    const top = cy - s / 2
    const bars = [0.5, 0.85, 0.65].map((v, i) => `<rect x="${left + s * (0.18 + i * 0.27)}" y="${top + s * (1 - v)}" width="${s * 0.16}" height="${s * v - 1.6}" rx="${s * 0.03}" fill="${CARD.chart}"/>`).join('')
    const badge = { x: cx + s / 2 + 1, y: cy + s / 2 - 1, r: s * 0.22, arm: s * 0.11 }
    return (
      `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="4" fill="${CARD.fill}" stroke="${CARD.blue}" stroke-width="0.9" stroke-dasharray="2.5 2"/>` +
      `<path d="M ${left} ${top} V ${top + s} H ${left + s}" stroke="${CARD.chart}" stroke-width="1.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/>` +
      bars +
      `<circle cx="${badge.x}" cy="${badge.y}" r="${badge.r}" fill="${CARD.blue}" stroke="${CARD.fill}" stroke-width="1"/>` +
      `<path d="M ${badge.x - badge.arm} ${badge.y} h ${2 * badge.arm} M ${badge.x} ${badge.y - badge.arm} v ${2 * badge.arm}" stroke="#ffffff" stroke-width="0.8" stroke-linecap="round"/>`
    )
  })
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${view.width} ${view.height}" width="100%" height="100%" aria-hidden="true">${slots.join('')}</svg>`
}

export function emptyPanel(center: { x: number; y: number }): Block {
  const { width, height } = NEW_PANEL_SIZE
  return { panel: buildPanel(DEFAULT_PANEL, NEW_PANEL_SIZE, { x: center.x - width / 2, y: center.y - height / 2 }), spaces: [] }
}

export function panelWithIcons(center: { x: number; y: number }, count = 3): Block {
  const gap = 20
  const side = NEW_SPACE_SIZE
  const width = count * side + (count - 1) * gap + 2 * DEFAULT_PANEL.padding
  const probe = innerOf(buildPanel(DEFAULT_PANEL, { width, height: 200 }, { x: 0, y: 0 }))
  const height = 200 - probe.height + side
  const panel = buildPanel(DEFAULT_PANEL, { width, height }, { x: center.x - width / 2, y: center.y - height / 2 })
  const room = innerOf(panel)
  const spaces = Array.from({ length: count }, (_, i) => buildIconSpace({ x: room.x + i * (side + gap), y: room.y }, { width: side, height: side }, DEFAULT_PANEL.color))
  return { panel, spaces }
}

function startLabels(look: SequenceLook, count: number): string[] {
  return Array.from({ length: count }, (_, i) => (look === 'timeline' ? `t = ${i}` : `Step ${i + 1}`))
}

export function sequenceOfSpaces(look: SequenceLook, count = 3): (center: { x: number; y: number }) => Block {
  return (center) => {
    const side = NEW_SPACE_SIZE
    const spaces = Array.from({ length: count }, (_, i) => buildIconSpace({ x: i * (side + LOOK_GAP[look]), y: 0 }, { width: side, height: side }))
    const box = (step: FabricObject) => (step instanceof IconSpace ? spaceBox(step) : { x: step.left, y: step.top, width: step.width, height: step.height })
    const panel = buildSequence({ ...DEFAULT_SEQUENCE, look, gap: LOOK_GAP[look], labels: startLabels(look, count) }, spaces, box)
    const area = sequenceBox(panel)
    const dx = center.x - (area.x + area.width / 2)
    const dy = center.y - (area.y + area.height / 2)
    for (const object of [panel, ...spaces]) {
      object.set({ left: object.left + dx, top: object.top + dy })
      object.setCoords()
    }
    return { panel, spaces }
  }
}

export function blockSvg({ panel, spaces, inner = [] }: Block): string {
  return partsSvg([panel, ...spaces, ...inner.flatMap((each) => each.objects)])
}

export function partsSvg(parts: readonly FabricObject[]): string {
  const rects = parts.map((part) => part.getBoundingRect())
  const left = Math.min(...rects.map((rect) => rect.left))
  const top = Math.min(...rects.map((rect) => rect.top))
  const width = Math.max(...rects.map((rect) => rect.left + rect.width)) - left
  const height = Math.max(...rects.map((rect) => rect.top + rect.height)) - top
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${left} ${top} ${width} ${height}" width="100%" height="100%" aria-hidden="true">${parts.map((part) => part.toSVG()).join('')}</svg>`
}

export const experimentTimeline =
  (style: TimelineStyle) =>
  (center: { x: number; y: number }): Block => ({ panel: buildTimeline({ ...DEFAULT_TIMELINE, style }, center), spaces: [] })

const PROCESS_START: Record<'cycle' | 'branch', { count: number; labels: string[]; title?: string }> = {
  cycle: { count: 4, labels: ['Step 1', 'Step 2', 'Step 3', 'Step 4'], title: 'Cycle' },
  branch: { count: 4, labels: ['Start', 'Group 1', 'Group 2', 'Group 3'] },
}

export function processOfSpaces(look: CycleLook | BranchLook): (center: { x: number; y: number }) => Block {
  return (center) => {
    const family = familyOf(look) === 'cycle' ? 'cycle' : 'branch'
    const start = PROCESS_START[family]
    const side = NEW_SPACE_SIZE
    const rough = (i: number) =>
      family === 'cycle'
        ? { x: 100 * Math.cos(-Math.PI / 2 + (i * 2 * Math.PI) / start.count), y: 100 * Math.sin(-Math.PI / 2 + (i * 2 * Math.PI) / start.count) }
        : i === 0
          ? { x: 0, y: 0 }
          : look === 'fan'
            ? { x: (i - 2) * 120, y: 200 }
            : { x: 200, y: (i - 2) * 100 }
    const spaces = Array.from({ length: start.count }, (_, i) => buildIconSpace(rough(i), { width: side, height: side }))
    const box = (step: FabricObject) => (step instanceof IconSpace ? spaceBox(step) : { x: step.left, y: step.top, width: step.width, height: step.height })
    const panel = buildSequence({ ...DEFAULT_SEQUENCE, look, gap: LOOK_GAP[look], labels: [...start.labels], title: start.title ?? '' }, spaces, box)
    const area = sequenceBox(panel)
    const dx = center.x - (area.x + area.width / 2)
    const dy = center.y - (area.y + area.height / 2)
    for (const object of [panel, ...spaces]) {
      object.set({ left: object.left + dx, top: object.top + dy })
      object.setCoords()
    }
    return { panel, spaces }
  }
}

export const wellPlate =
  (look: PlateLook) =>
  (center: { x: number; y: number }): Block => ({ panel: buildPlate(look, center), spaces: [] })

export const graphicalAbstract =
  (look: AbstractLook) =>
  (center: { x: number; y: number }, area?: { width: number; height: number }): Block => {
    const { block, spaces } = buildAbstract(look, center, area)
    return { panel: block, spaces }
  }

export const legendBlock =
  (look: LegendLook) =>
  (center: { x: number; y: number }): Block => ({ panel: buildLegend(look, center), spaces: [] })

export const scaleBarBlock =
  (look: ScaleBarLook) =>
  (center: { x: number; y: number }): Block => ({ panel: buildScaleBar(look, center), spaces: [] })

export const zoomInset =
  (look: InsetLook) =>
  (center: { x: number; y: number }): Block => {
    const { inset, marker, space } = buildZoomInset(look, center)
    return { panel: inset, spaces: [space, marker] }
  }

export const labeledIcon =
  (look: LabelLook) =>
  (center: { x: number; y: number }): Block => {
    const { block, space, labels } = buildLabeledIcon(look, center)
    return { panel: block, spaces: [space, ...labels] }
  }

export const pathwayCascade =
  (look: PathwayLook) =>
  (center: { x: number; y: number }): Block => {
    const { pathway, spaces } = buildPathway(look, center)
    return { panel: pathway, spaces }
  }
