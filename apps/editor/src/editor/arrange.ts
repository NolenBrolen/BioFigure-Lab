export type Box = { left: number; top: number; width: number; height: number }
export type Move = { dx: number; dy: number }

export type AlignEdge = 'left' | 'center' | 'right' | 'top' | 'middle' | 'bottom'
export type Axis = 'horizontal' | 'vertical'

export const SNAP_DISTANCE_PX = 6

export function boundsOf(boxes: readonly Box[]): Box {
  const left = Math.min(...boxes.map((box) => box.left))
  const top = Math.min(...boxes.map((box) => box.top))
  const right = Math.max(...boxes.map((box) => box.left + box.width))
  const bottom = Math.max(...boxes.map((box) => box.top + box.height))
  return { left, top, width: right - left, height: bottom - top }
}

export function align(boxes: readonly Box[], edge: AlignEdge, page: Box): Move[] {
  const target = boxes.length === 1 ? page : boundsOf(boxes)
  return boxes.map((box) => {
    switch (edge) {
      case 'left':
        return { dx: target.left - box.left, dy: 0 }
      case 'center':
        return { dx: target.left + target.width / 2 - (box.left + box.width / 2), dy: 0 }
      case 'right':
        return { dx: target.left + target.width - (box.left + box.width), dy: 0 }
      case 'top':
        return { dx: 0, dy: target.top - box.top }
      case 'middle':
        return { dx: 0, dy: target.top + target.height / 2 - (box.top + box.height / 2) }
      case 'bottom':
        return { dx: 0, dy: target.top + target.height - (box.top + box.height) }
    }
  })
}

export function distribute(boxes: readonly Box[], axis: Axis, fixed: readonly boolean[] = []): Move[] {
  const moves = boxes.map(() => ({ dx: 0, dy: 0 }))
  if (boxes.length < 3) return moves
  const start = (box: Box) => (axis === 'horizontal' ? box.left : box.top)
  const size = (box: Box) => (axis === 'horizontal' ? box.width : box.height)
  const ordered = boxes.map((box, index) => ({ box, index })).sort((a, b) => start(a.box) - start(b.box))
  const moveTo = (box: Box, index: number, at: number) => {
    const shift = at - start(box)
    moves[index] = axis === 'horizontal' ? { dx: shift, dy: 0 } : { dx: 0, dy: shift }
  }
  if (fixed.some(Boolean)) {
    let anchor = 0
    for (let place = 1; place < ordered.length; place++) {
      const here = ordered[place]
      const from = ordered[anchor]
      if (!here || !from) continue
      if (place < ordered.length - 1 && !fixed[here.index]) continue
      const before = from.box
      const run = ordered.slice(anchor + 1, place)
      const opening = start(before) + size(before)
      const gap = (start(here.box) - opening - run.reduce((sum, each) => sum + size(each.box), 0)) / (run.length + 1)
      let next = opening + gap
      for (const { box, index } of run) {
        moveTo(box, index, next)
        next += size(box) + gap
      }
      anchor = place
    }
    return moves
  }
  const from = Math.min(...boxes.map(start))
  const to = Math.max(...boxes.map((box) => start(box) + size(box)))
  const gap = (to - from - boxes.reduce((sum, box) => sum + size(box), 0)) / (boxes.length - 1)
  let next = from
  for (const { box, index } of ordered) {
    moveTo(box, index, next)
    next += size(box) + gap
  }
  return moves
}

export type Guide = { axis: 'x' | 'y'; at: number; from: number; to: number }

export type SnapResult = Move & { guides: Guide[] }

const linesOf = (box: Box, axis: 'x' | 'y'): number[] => {
  const start = axis === 'x' ? box.left : box.top
  const size = axis === 'x' ? box.width : box.height
  return [start, start + size / 2, start + size]
}

function snapAxis(moving: Box, targets: readonly Box[], axis: 'x' | 'y', distance: number, grid: number | undefined) {
  const own = linesOf(moving, axis)
  let best: number | undefined
  for (const target of targets) {
    for (const line of linesOf(target, axis)) {
      for (const mine of own) {
        const shift = line - mine
        if (Math.abs(shift) <= distance && (best === undefined || Math.abs(shift) < Math.abs(best))) best = shift
      }
    }
  }
  if (best === undefined && grid !== undefined && grid > 0) {
    const edges = own.filter((_, index) => index !== 1)
    for (const mine of edges) {
      const shift = Math.round(mine / grid) * grid - mine
      if (Math.abs(shift) <= distance && (best === undefined || Math.abs(shift) < Math.abs(best))) best = shift
    }
  }
  return best ?? 0
}

export function snap(moving: Box, others: readonly Box[], page: Box, distance: number, grid?: number): SnapResult {
  const targets = [page, ...others]
  const dx = snapAxis(moving, targets, 'x', distance, grid)
  const dy = snapAxis(moving, targets, 'y', distance, grid)
  const placed = { ...moving, left: moving.left + dx, top: moving.top + dy }
  return { dx, dy, guides: [...guidesFor(placed, targets, 'x'), ...guidesFor(placed, targets, 'y')] }
}

export function marginBox(page: Box, margin: number): Box | undefined {
  if (margin <= 0 || page.width <= margin * 2 || page.height <= margin * 2) return undefined
  return { left: page.left + margin, top: page.top + margin, width: page.width - margin * 2, height: page.height - margin * 2 }
}

export function touchesMargin(guides: readonly Guide[], margin: Box): boolean {
  const edges = { x: [margin.left, margin.left + margin.width], y: [margin.top, margin.top + margin.height] }
  return guides.some((guide) => edges[guide.axis].some((edge) => Math.abs(edge - guide.at) < 0.5))
}

export type Side = 'start' | 'end'

function snapLine(edge: number, targets: readonly Box[], axis: 'x' | 'y', distance: number, grid: number | undefined): number | undefined {
  let best: number | undefined
  for (const target of targets) {
    for (const line of linesOf(target, axis)) {
      const shift = line - edge
      if (Math.abs(shift) <= distance && (best === undefined || Math.abs(shift) < Math.abs(best))) best = shift
    }
  }
  if (best === undefined && grid !== undefined && grid > 0) {
    const shift = Math.round(edge / grid) * grid - edge
    if (Math.abs(shift) <= distance) best = shift
  }
  return best
}

const sideEdge = (box: Box, axis: 'x' | 'y', side: Side) => {
  const start = axis === 'x' ? box.left : box.top
  return side === 'start' ? start : start + (axis === 'x' ? box.width : box.height)
}

function moveEdge(box: Box, axis: 'x' | 'y', side: Side, shift: number): Box {
  if (axis === 'x') return side === 'start' ? { ...box, left: box.left + shift, width: box.width - shift } : { ...box, width: box.width + shift }
  return side === 'start' ? { ...box, top: box.top + shift, height: box.height - shift } : { ...box, height: box.height + shift }
}

function sizeAxis(box: Box, axis: 'x' | 'y', side: Side, size: number): Box {
  const now = axis === 'x' ? box.width : box.height
  return moveEdge(box, axis, side, size - now)
}

export function snapResize(moving: Box, sides: { x?: Side; y?: Side }, others: readonly Box[], page: Box, distance: number, grid?: number, keepRatio = false): { box: Box; guides: Guide[] } {
  const targets = [page, ...others]
  const shifts = {
    x: sides.x && snapLine(sideEdge(moving, 'x', sides.x), targets, 'x', distance, grid),
    y: sides.y && snapLine(sideEdge(moving, 'y', sides.y), targets, 'y', distance, grid),
  }
  let box = moving
  if (keepRatio && sides.x && sides.y && moving.width > 0 && moving.height > 0) {
    const useX = shifts.x !== undefined && (shifts.y === undefined || Math.abs(shifts.x) <= Math.abs(shifts.y))
    const axis = useX ? 'x' : shifts.y !== undefined ? 'y' : undefined
    if (axis) {
      const other = axis === 'x' ? 'y' : 'x'
      box = moveEdge(box, axis, sides[axis]!, shifts[axis]!)
      const ratio = axis === 'x' ? box.width / moving.width : box.height / moving.height
      box = sizeAxis(box, other, sides[other]!, (other === 'x' ? moving.width : moving.height) * ratio)
    }
  } else {
    if (sides.x && shifts.x !== undefined) box = moveEdge(box, 'x', sides.x, shifts.x)
    if (sides.y && shifts.y !== undefined) box = moveEdge(box, 'y', sides.y, shifts.y)
  }
  if (box.width < 1 || box.height < 1) return { box: moving, guides: [] }
  const dragged = (['x', 'y'] as const).flatMap((axis) => (sides[axis] ? [{ axis, at: sideEdge(box, axis, sides[axis]) }] : []))
  const guides = [...guidesFor(box, targets, 'x'), ...guidesFor(box, targets, 'y')].filter((guide) => dragged.some((edge) => edge.axis === guide.axis && Math.abs(edge.at - guide.at) < 0.5))
  return { box, guides }
}

export function snapPoint(point: { x: number; y: number }, others: readonly Box[], page: Box, distance: number, grid?: number): { x: number; y: number; guides: Guide[] } {
  const result = snap({ left: point.x, top: point.y, width: 0, height: 0 }, others, page, distance, grid)
  return { x: point.x + result.dx, y: point.y + result.dy, guides: result.guides }
}

function guidesFor(box: Box, targets: readonly Box[], axis: 'x' | 'y'): Guide[] {
  const guides: Guide[] = []
  const own = linesOf(box, axis)
  const across = (b: Box) => (axis === 'x' ? [b.top, b.top + b.height] : [b.left, b.left + b.width])
  const [boxFrom, boxTo] = across(box) as [number, number]
  for (const target of targets) {
    const [targetFrom, targetTo] = across(target) as [number, number]
    for (const line of linesOf(target, axis)) {
      if (!own.some((mine) => Math.abs(mine - line) < 0.5)) continue
      const from = Math.min(boxFrom, targetFrom)
      const to = Math.max(boxTo, targetTo)
      const same = guides.find((guide) => Math.abs(guide.at - line) < 0.5)
      if (same) {
        same.from = Math.min(same.from, from)
        same.to = Math.max(same.to, to)
      } else guides.push({ axis, at: line, from, to })
    }
  }
  return guides
}

export const PASTE_OFFSET_PX = 10
