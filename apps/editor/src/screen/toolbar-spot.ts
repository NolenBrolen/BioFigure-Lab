export function toolbarSpot({ top, bottom, height, areaHeight, gap, clearance }: { top: number; bottom: number; height: number; areaHeight: number; gap: number; clearance: number }): { top: number; below: boolean } {
  const above = top - gap - clearance - height
  if (above >= gap) return { top: above, below: false }
  const under = bottom + gap
  if (under + height <= areaHeight - gap) return { top: under, below: true }
  return { top: gap, below: true }
}
