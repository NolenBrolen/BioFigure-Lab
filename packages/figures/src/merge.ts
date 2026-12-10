/** A clash copy's slide id starts with this, so a device that downloads it knows what it is. */
export const CLASH_PREFIX = 'clash-'

export type SlideRef = { id: string; hash: string }

export type MergeState = {
  name: string
  page: unknown
  deletedAt: number | null
  slides: SlideRef[]
}

export type MergedSlide = SlideRef & {
  /** Where the contents come from: this device or the server. */
  from: 'local' | 'remote'
  /** For a clash copy: the id of this device's slide whose contents it carries. */
  copyOf?: string
}

export type MergeResult = {
  name: string
  page: unknown
  deletedAt: number | null
  slides: MergedSlide[]
  /** Slides that changed on both sides, by the id they keep (the server's version). */
  clashes: string[]
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

function pick<T>(base: T | undefined, local: T, remote: T, hasBase: boolean): T {
  if (!hasBase) return local
  return same(local, base) ? remote : local
}

export function mergeFigure(base: MergeState | undefined, local: MergeState, remote: MergeState, newId: () => string): MergeResult {
  const baseHash = new Map(base?.slides.map((s) => [s.id, s.hash]))
  const localHash = new Map(local.slides.map((s) => [s.id, s.hash]))
  const remoteHash = new Map(remote.slides.map((s) => [s.id, s.hash]))
  const changedHere = (id: string) => localHash.get(id) !== baseHash.get(id)
  const changedThere = (id: string) => remoteHash.get(id) !== baseHash.get(id)

  const kept = new Map<string, MergedSlide>()
  const clashes: string[] = []
  for (const id of new Set([...localHash.keys(), ...remoteHash.keys()])) {
    const here = localHash.get(id)
    const there = remoteHash.get(id)
    if (here !== undefined && there !== undefined) {
      if (here === there || !changedHere(id)) kept.set(id, { id, hash: there, from: 'remote' })
      else if (!changedThere(id)) kept.set(id, { id, hash: here, from: 'local' })
      else {
        kept.set(id, { id, hash: there, from: 'remote' })
        clashes.push(id)
      }
    } else if (here !== undefined) {
      if (!baseHash.has(id) || changedHere(id)) kept.set(id, { id, hash: here, from: 'local' })
    } else if (there !== undefined) {
      if (!baseHash.has(id) || changedThere(id)) kept.set(id, { id, hash: there, from: 'remote' })
    }
  }

  const baseOrder = (base?.slides ?? []).map((s) => s.id)
  const relative = (list: string[]) => list.filter((id) => baseOrder.includes(id) && kept.has(id))
  const localMoved = !same(relative(local.slides.map((s) => s.id)), relative(baseOrder))
  const [lead, other] = localMoved ? [local.slides, remote.slides] : [remote.slides, local.slides]
  const order = lead.map((s) => s.id).filter((id) => kept.has(id))
  const otherIds = other.map((s) => s.id)
  otherIds.forEach((id, i) => {
    if (!kept.has(id) || order.includes(id)) return
    const before = otherIds.slice(0, i).reverse().find((prev) => order.includes(prev))
    order.splice(before === undefined ? 0 : order.indexOf(before) + 1, 0, id)
  })

  const slides: MergedSlide[] = []
  for (const id of order) {
    const slide = kept.get(id)
    if (!slide) continue
    slides.push(slide)
    if (clashes.includes(id)) slides.push({ id: newId(), hash: localHash.get(id) ?? '', from: 'local', copyOf: id })
  }

  const hasBase = base !== undefined
  return {
    name: pick(base?.name, local.name, remote.name, hasBase),
    page: pick(base?.page, local.page, remote.page, hasBase),
    deletedAt: pick(base?.deletedAt, local.deletedAt, remote.deletedAt, hasBase),
    slides: slides.length > 0 ? slides : remote.slides.map((s) => ({ ...s, from: 'remote' as const })),
    clashes,
  }
}
