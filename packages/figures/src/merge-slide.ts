type Canvas = Record<string, unknown>

/** What a merge gives: the merged canvas (undefined for an empty slide), or null when it has to stay a clash. */
export type SlideMerge = { canvas: string | undefined } | null

const text = (value: unknown) => JSON.stringify(value)

function parse(canvas: string | undefined): Canvas | null {
  if (canvas === undefined) return {}
  try {
    const value: unknown = JSON.parse(canvas)
    return value && typeof value === 'object' && !Array.isArray(value) ? (value as Canvas) : null
  } catch {
    return null
  }
}

const idOf = (object: unknown): string | undefined => {
  const id = object && typeof object === 'object' ? (object as { figureId?: unknown }).figureId : undefined
  return typeof id === 'string' && id !== '' ? id : undefined
}

function allIds(objects: readonly unknown[]): Set<string> | null {
  const seen = new Set<string>()
  const walk = (list: readonly unknown[]): boolean =>
    list.every((object) => {
      const id = idOf(object)
      if (id === undefined || seen.has(id)) return false
      seen.add(id)
      const inner = (object as { objects?: unknown }).objects
      return !Array.isArray(inner) || walk(inner)
    })
  return walk(objects) ? seen : null
}

function objectsOf(canvas: Canvas): { order: string[]; byId: Map<string, string> } | null {
  const list = canvas.objects ?? []
  if (!Array.isArray(list) || !allIds(list)) return null
  const byId = new Map(list.map((object) => [idOf(object)!, text(object)]))
  return { order: [...byId.keys()], byId }
}

function pick(base: string | undefined, local: string | undefined, remote: string | undefined): { value: string | undefined } | null {
  if (local === remote || local === base) return { value: remote }
  if (remote === base) return { value: local }
  return null
}

export function mergeSlideCanvas(base: string | undefined, local: string | undefined, remote: string | undefined): SlideMerge {
  if (local === remote || local === base) return { canvas: remote }
  if (remote === base) return { canvas: local }
  const b = parse(base)
  const l = parse(local)
  const r = parse(remote)
  if (!b || !l || !r) return null
  const bo = objectsOf(b)
  const lo = objectsOf(l)
  const ro = objectsOf(r)
  if (!bo || !lo || !ro) return null

  const kept = new Map<string, string>()
  for (const id of new Set([...lo.order, ...ro.order])) {
    const was = bo.byId.get(id)
    const here = lo.byId.get(id)
    const there = ro.byId.get(id)
    if (here !== undefined && there !== undefined) {
      const chosen = pick(was, here, there)
      if (!chosen) return null
      kept.set(id, chosen.value!)
    } else if (here !== undefined) {
      if (was === undefined || here !== was) kept.set(id, here)
    } else if (there !== undefined) {
      if (was === undefined || there !== was) kept.set(id, there)
    }
  }

  const relative = (order: string[]) => order.filter((id) => bo.byId.has(id) && lo.byId.has(id) && ro.byId.has(id) && kept.has(id))
  const baseRelative = text(relative(bo.order))
  const localMoved = text(relative(lo.order)) !== baseRelative
  const remoteMoved = text(relative(ro.order)) !== baseRelative
  if (localMoved && remoteMoved && text(relative(lo.order)) !== text(relative(ro.order))) return null
  const [lead, other] = localMoved ? [lo.order, ro.order] : [ro.order, lo.order]
  const order = lead.filter((id) => kept.has(id))
  other.forEach((id, i) => {
    if (!kept.has(id) || order.includes(id)) return
    const before = other.slice(0, i).reverse().find((prev) => order.includes(prev))
    order.splice(before === undefined ? 0 : order.indexOf(before) + 1, 0, id)
  })
  const objects = order.map((id) => JSON.parse(kept.get(id)!) as unknown)
  if (!allIds(objects)) return null

  const merged: Canvas = {}
  for (const key of new Set([...Object.keys(r), ...Object.keys(l), ...Object.keys(b)])) {
    if (key === 'objects') {
      merged.objects = objects
      continue
    }
    const chosen = pick(b[key] === undefined ? undefined : text(b[key]), l[key] === undefined ? undefined : text(l[key]), r[key] === undefined ? undefined : text(r[key]))
    if (!chosen) return null
    if (chosen.value !== undefined) merged[key] = JSON.parse(chosen.value) as unknown
  }
  return { canvas: text(merged) }
}
