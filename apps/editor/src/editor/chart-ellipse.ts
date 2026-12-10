/** As ggplot2's stat_ellipse(type = "norm"): centered on the mean, shaped by the sample covariance S (n − 1), the set where (p − mean)ᵀ S⁻¹ (p − mean) = 2 · F(level; 2, n − 1). */
export type Ellipse = {
  cx: number
  cy: number
  rx: number
  ry: number
  angle: number
}

export function ellipseScale(level: number, n: number): number {
  const m = n - 1
  return Math.sqrt(m * ((1 - level) ** (-2 / m) - 1))
}

export function confidenceEllipse(points: readonly { x: number; y: number }[], level: number): Ellipse | undefined {
  const n = points.length
  if (n < 3 || !(level > 0 && level < 1)) return undefined
  let cx = 0
  let cy = 0
  for (const p of points) {
    cx += p.x
    cy += p.y
  }
  cx /= n
  cy /= n
  let sxx = 0
  let syy = 0
  let sxy = 0
  for (const p of points) {
    const dx = p.x - cx
    const dy = p.y - cy
    sxx += dx * dx
    syy += dy * dy
    sxy += dx * dy
  }
  sxx /= n - 1
  syy /= n - 1
  sxy /= n - 1
  const mid = (sxx + syy) / 2
  const reach = Math.hypot((sxx - syy) / 2, sxy)
  const big = mid + reach
  const small = mid - reach
  if (!Number.isFinite(big) || !(big > 0) || !(small > big * 1e-12)) return undefined
  const k = ellipseScale(level, n)
  return { cx, cy, rx: k * Math.sqrt(big), ry: k * Math.sqrt(small), angle: 0.5 * Math.atan2(2 * sxy, sxx - syy) }
}

export function ellipseOutline(e: Ellipse, steps = 72): { x: number; y: number }[] {
  const cos = Math.cos(e.angle)
  const sin = Math.sin(e.angle)
  return Array.from({ length: steps }, (_, k) => {
    const t = (2 * Math.PI * k) / steps
    const a = e.rx * Math.cos(t)
    const b = e.ry * Math.sin(t)
    return { x: e.cx + a * cos - b * sin, y: e.cy + a * sin + b * cos }
  })
}
