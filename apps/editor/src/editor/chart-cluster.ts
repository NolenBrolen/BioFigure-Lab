/**
 * Follows scipy's `linkage` + `dendrogram` (and seaborn's clustermap), so the leaf order matches theirs:
 * - merge k makes cluster n + k; its two parts are listed smaller number first;
 * - the leaf order walks the tree from the last merge, first part before second.
 * Correlation distance is 1 - Pearson's r, as scipy's 'correlation'; a Euclidean distance over missing places is scaled up as R's dist() does (sum × all / used).
 */

export type ClusterDistance = 'euclidean' | 'correlation'
export type ClusterLinkage = 'average' | 'complete'

export type Merge = { a: number; b: number; height: number; size: number }

export type ClusterTree = { order: number[]; merges: Merge[] }

const finite = (v: number | null | undefined): v is number => typeof v === 'number' && Number.isFinite(v)

const NO_OVERLAP_DISTANCE_FACTOR = 1.5

export function distanceBetween(x: readonly (number | null)[], y: readonly (number | null)[], distance: ClusterDistance): number | null {
  const a: number[] = []
  const b: number[] = []
  const all = Math.max(x.length, y.length)
  for (let i = 0; i < all; i++) {
    const p = x[i]
    const q = y[i]
    if (finite(p) && finite(q)) {
      a.push(p)
      b.push(q)
    }
  }
  const n = a.length
  if (n === 0) return null
  if (distance === 'euclidean') {
    let sum = 0
    for (let i = 0; i < n; i++) sum += ((a[i] ?? 0) - (b[i] ?? 0)) ** 2
    return Math.sqrt((sum * all) / n)
  }
  const ma = a.reduce((s, v) => s + v, 0) / n
  const mb = b.reduce((s, v) => s + v, 0) / n
  let sab = 0
  let saa = 0
  let sbb = 0
  for (let i = 0; i < n; i++) {
    const da = (a[i] ?? 0) - ma
    const db = (b[i] ?? 0) - mb
    sab += da * db
    saa += da * da
    sbb += db * db
  }
  if (saa === 0 || sbb === 0) return null
  return Math.max(0, 1 - sab / Math.sqrt(saa * sbb))
}

export function cluster(vectors: readonly (readonly (number | null)[])[], distance: ClusterDistance, linkage: ClusterLinkage): ClusterTree {
  const n = vectors.length
  if (n < 2) return { order: vectors.map((_, i) => i), merges: [] }
  const d: number[][] = Array.from({ length: n }, () => Array.from({ length: n }, () => 0))
  let largest = 0
  const unknown: [number, number][] = []
  for (let i = 0; i < n; i++)
    for (let j = i + 1; j < n; j++) {
      const v = distanceBetween(vectors[i] ?? [], vectors[j] ?? [], distance)
      if (v === null) unknown.push([i, j])
      else largest = Math.max(largest, v)
      const row = d[i]
      const col = d[j]
      if (row) row[j] = v ?? 0
      if (col) col[i] = v ?? 0
    }
  const filler = largest > 0 ? largest * NO_OVERLAP_DISTANCE_FACTOR : 1
  for (const [i, j] of unknown) {
    const row = d[i]
    const col = d[j]
    if (row) row[j] = filler
    if (col) col[i] = filler
  }

  const alive = Array.from({ length: n }, (_, i) => i)
  const id = Array.from({ length: n }, (_, i) => i)
  const size = Array.from({ length: n }, () => 1)
  const merges: Merge[] = []
  while (alive.length > 1) {
    let best = Infinity
    let bi = -1
    let bj = -1
    for (let x = 0; x < alive.length; x++) {
      const i = alive[x] ?? 0
      const row = d[i] ?? []
      for (let y = x + 1; y < alive.length; y++) {
        const j = alive[y] ?? 0
        const v = row[j] ?? Infinity
        if (v < best) {
          best = v
          bi = i
          bj = j
        }
      }
    }
    const si = size[bi] ?? 1
    const sj = size[bj] ?? 1
    const ia = id[bi] ?? 0
    const ib = id[bj] ?? 0
    merges.push({ a: Math.min(ia, ib), b: Math.max(ia, ib), height: best, size: si + sj })
    const rowI = d[bi] ?? []
    const rowJ = d[bj] ?? []
    for (const k of alive) {
      if (k === bi || k === bj) continue
      const dik = rowI[k] ?? 0
      const djk = rowJ[k] ?? 0
      const v = linkage === 'average' ? (si * dik + sj * djk) / (si + sj) : Math.max(dik, djk)
      rowI[k] = v
      const other = d[k]
      if (other) other[bi] = v
    }
    size[bi] = si + sj
    id[bi] = n + merges.length - 1
    alive.splice(alive.indexOf(bj), 1)
  }

  const order: number[] = []
  const stack = [2 * n - 2]
  while (stack.length) {
    const node = stack.pop() ?? 0
    if (node < n) {
      order.push(node)
      continue
    }
    const m = merges[node - n]
    if (!m) continue
    stack.push(m.b, m.a)
  }
  return { order, merges }
}

export function zScoreRows(cells: readonly (readonly (number | null)[])[]): (number | null)[][] {
  return cells.map((row) => {
    const values = row.filter(finite)
    const n = values.length
    const mean = n ? values.reduce((s, v) => s + v, 0) / n : 0
    const sd = n > 1 ? Math.sqrt(values.reduce((s, v) => s + (v - mean) ** 2, 0) / (n - 1)) : 0
    return row.map((v) => (finite(v) ? (sd > 0 ? (v - mean) / sd : 0) : null))
  })
}

export function dendrogramShape(tree: ClusterTree): { along: number; depth: number; parts: [{ along: number; depth: number }, { along: number; depth: number }] }[] {
  const n = tree.order.length
  const top = Math.max(0, ...tree.merges.map((m) => m.height)) || 1
  const place = new Map<number, { along: number; depth: number }>()
  tree.order.forEach((leaf, i) => place.set(leaf, { along: i + 0.5, depth: 0 }))
  return tree.merges.map((m, k) => {
    const a = place.get(m.a) ?? { along: 0, depth: 0 }
    const b = place.get(m.b) ?? { along: 0, depth: 0 }
    const joint = { along: (a.along + b.along) / 2, depth: m.height / top }
    place.set(n + k, joint)
    return { ...joint, parts: [a, b] }
  })
}
