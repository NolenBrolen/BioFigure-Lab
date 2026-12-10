import { tFor } from '@biofigure-lab/i18n'

import { scaleBarBlock, type Block } from '../editor/blocks'
import type { ScaleBarLook } from '../editor/scale-bar'

const tp = tFor('properties')

type ScaleBarCard = { id: string; name: string; title: string; look: ScaleBarLook; make: (center: { x: number; y: number }) => Block }

export const SCALE_BAR_BLOCKS: readonly ScaleBarCard[] = [
  { id: 'scalebar-plain', get name() { return tp('scaleBar.plainBar') }, get title() { return tp('scaleBar.addPlain') }, look: 'plain', make: scaleBarBlock('plain') },
  { id: 'scalebar-plate', get name() { return tp('scaleBar.onAPlate') }, get title() { return tp('scaleBar.addPlate') }, look: 'plate', make: scaleBarBlock('plate') },
  { id: 'scalebar-ruler', get name() { return tp('scaleBar.ruler') }, get title() { return tp('scaleBar.addRuler') }, look: 'ruler', make: scaleBarBlock('ruler') },
]
