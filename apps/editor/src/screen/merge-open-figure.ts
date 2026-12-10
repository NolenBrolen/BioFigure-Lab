import { CLASH_PREFIX, mergeFigure, mergeSlideCanvas, type MergeState } from '@biofigure-lab/figures'

import { newId } from '../editor/new-id'
import type { Slide } from '../editor/storage'
import type { FigureSnapshot } from './figure-snapshot'

type Side = { name: string; slides: readonly Slide[] }

export type OpenMerge = { name: string; slides: Slide[]; clashes: number[] }

const stateOf = (name: string, slides: readonly (readonly [string, string | undefined])[]): MergeState => ({
  name,
  page: null,
  deletedAt: null,
  slides: slides.map(([id, canvas]) => ({ id, hash: canvas ?? '' })),
})
const pairs = (slides: readonly Slide[]) => slides.map((slide) => [slide.id, slide.canvas] as const)

export function mergeOpenFigure(saved: FigureSnapshot, mine: Side, theirs: Side, makeId: () => string = () => `${CLASH_PREFIX}${newId()}`): OpenMerge {
  const result = mergeFigure(stateOf(saved.name, saved.slides), stateOf(mine.name, pairs(mine.slides)), stateOf(theirs.name, pairs(theirs.slides)), makeId)
  const before = new Map(saved.slides)
  const joined = new Map<string, string | undefined>()
  for (const id of result.clashes) {
    const merged = mergeSlideCanvas(before.get(id), mine.slides.find((slide) => slide.id === id)?.canvas, theirs.slides.find((slide) => slide.id === id)?.canvas)
    if (merged) joined.set(id, merged.canvas)
  }
  const slides: Slide[] = []
  const clashes: number[] = []
  for (const merged of result.slides) {
    if (merged.copyOf !== undefined && joined.has(merged.copyOf)) continue
    const theirSlide = theirs.slides.find((slide) => slide.id === merged.id)
    if (joined.has(merged.id) && theirSlide) {
      slides.push({ ...theirSlide, canvas: joined.get(merged.id) })
    } else if (merged.from === 'local') {
      const original = mine.slides.find((slide) => slide.id === (merged.copyOf ?? merged.id))
      if (!original) continue
      if (merged.copyOf !== undefined) clashes.push(slides.length)
      slides.push(merged.copyOf !== undefined ? { ...original, id: merged.id, clashCopy: true, clashFrom: undefined } : original)
    } else if (theirSlide) slides.push(theirSlide)
  }
  return { name: result.name, slides: slides.length > 0 ? slides : [...theirs.slides], clashes }
}
