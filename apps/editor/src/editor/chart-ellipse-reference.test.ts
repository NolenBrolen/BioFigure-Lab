/**
 * The group confidence ellipses against numpy and scipy (BIO-239): ellipses.json is written by
 * scripts/stats-reference/make_ellipses.py, which builds each ellipse as ggplot2's stat_ellipse(type = "norm") does
 * (center, sample covariance, √(2 · F(level; 2, n − 1)), the edge through the covariance's Cholesky factor).
 */
import { describe, expect, it } from 'vitest'

import { confidenceEllipse, ellipseOutline, ellipseScale, type Ellipse } from './chart-ellipse'
import reference from './stats-fixtures/ellipses.json'

const near = (actual: number | undefined, expected: number, rel = 1e-6) => expect(Math.abs((actual ?? Number.NaN) - expected)).toBeLessThanOrEqual(rel * Math.max(Math.abs(expected), 1))

/** How far out a point is on the ellipse's own axes: 1 on its edge. */
function onEdge(e: Ellipse, x: number, y: number): number {
  const dx = x - e.cx
  const dy = y - e.cy
  const a = (dx * Math.cos(e.angle) + dy * Math.sin(e.angle)) / e.rx
  const b = (-dx * Math.sin(e.angle) + dy * Math.cos(e.angle)) / e.ry
  return Math.hypot(a, b)
}

describe('Confidence ellipses match numpy and scipy', () => {
  for (const c of reference.cases) {
    it(c.name, () => {
      const points = c.points.map(([x, y]) => ({ x: x!, y: y! }))
      const e = confidenceEllipse(points, c.level)
      expect(e).toBeDefined()
      if (!e) return
      near(ellipseScale(c.level, points.length), c.scale)
      near(e.cx, c.cx)
      near(e.cy, c.cy)
      near(e.rx, c.rx)
      near(e.ry, c.ry)
      near(e.angle, c.angle)
      // ggplot2's own edge lies on our ellipse, and our outline on its.
      for (const [x, y] of c.edge) near(onEdge(e, x!, y!), 1)
      for (const p of ellipseOutline(e, 24)) near(onEdge(e, p.x, p.y), 1)
    })
  }

  it('has no ellipse for fewer than 3 points or points on one line', () => {
    expect(confidenceEllipse([{ x: 0, y: 0 }, { x: 1, y: 1 }], 0.95)).toBeUndefined()
    expect(confidenceEllipse([{ x: 0, y: 0 }, { x: 1, y: 2 }, { x: 2, y: 4 }], 0.95)).toBeUndefined()
  })
})
