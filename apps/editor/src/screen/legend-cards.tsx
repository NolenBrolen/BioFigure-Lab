import { tFor } from '@biofigure-lab/i18n'
import { legendBlock, type Block } from '../editor/blocks'
import type { LegendLook } from '../editor/legend-block'

const tp = tFor('properties')

type LegendCard = { id: string; name: string; title: string; look: LegendLook; make: (center: { x: number; y: number }) => Block }

export const LEGEND_BLOCKS: readonly LegendCard[] = [
  { id: 'legend-plain', get name() { return tp('legend.plainKey') }, get title() { return tp('legend.addPlain') }, look: 'plain', make: legendBlock('plain') },
  { id: 'legend-boxed', get name() { return tp('legend.boxedKey') }, get title() { return tp('legend.addBoxed') }, look: 'boxed', make: legendBlock('boxed') },
  { id: 'legend-chips', get name() { return tp('legend.legendChips') }, get title() { return tp('legend.addChips') }, look: 'chips', make: legendBlock('chips') },
]
