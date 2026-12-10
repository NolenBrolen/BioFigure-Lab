import { describe, expect, it } from 'vitest'

import { cluster, distanceBetween, zScoreRows, type ClusterDistance, type ClusterLinkage } from './chart-cluster'
import reference from './stats-fixtures/cluster-reference.json'

type Case = { name: string; cells: number[][]; distance: ClusterDistance; linkage: ClusterLinkage; zScore: boolean; rows: { order: number[]; heights: number[] }; columns: { order: number[]; heights: number[] } }

const transpose = (m: (number | null)[][]) => (m[0] ?? []).map((_, c) => m.map((row) => row[c] ?? null))

describe('clustering matches scipy (stats-fixtures/cluster-reference.json)', () => {
  it.each((reference.cases as Case[]).map((c) => [c.name, c] as const))('%s', (_, c) => {
    const data = c.zScore ? zScoreRows(c.cells) : c.cells
    for (const [side, vectors] of [['rows', data], ['columns', transpose(data)]] as const) {
      const tree = cluster(vectors, c.distance, c.linkage)
      expect(tree.order, side).toEqual(c[side].order)
      tree.merges.forEach((m, k) => expect(m.height).toBeCloseTo(c[side].heights[k] ?? NaN, 9))
    }
  })
})

describe('clustering with empty cells', () => {
  it('uses only shared places, scaled up for the missing ones as R does, and handles a pair with nothing shared', () => {
    // Shared places 0 and 2: (1² + 2²) × 3 / 2.
    expect(distanceBetween([1, null, 3], [2, 5, 5], 'euclidean')).toBeCloseTo(Math.sqrt(7.5), 12)
    expect(distanceBetween([1, null], [null, 2], 'euclidean')).toBeNull()
    const tree = cluster([[1, null], [null, 2], [1.1, null]], 'euclidean', 'average')
    expect(tree.order).toHaveLength(3)
    expect(tree.merges[0]).toMatchObject({ a: 0, b: 2 })
  })

  it('treats a pair with nothing shared as 1.5 times the largest known distance', () => {
    const tree = cluster([[0, null], [3, null], [null, 7]], 'euclidean', 'average')
    const near = 3 * Math.SQRT2
    expect(tree.merges[0]?.height).toBeCloseTo(near, 9)
    expect(tree.merges[1]?.height).toBeCloseTo(near * 1.5, 9)
  })

  it('turns each row into z-scores (n - 1), a flat row into 0s, empty cells kept', () => {
    const [a, flat] = zScoreRows([[1, 2, null, 3], [4, 4, 4]])
    expect(a).toEqual([-1, 0, null, 1])
    expect(flat).toEqual([0, 0, 0])
  })
})
