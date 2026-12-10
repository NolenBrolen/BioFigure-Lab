import { describe, expect, it } from 'vitest'

import { toolbarSpot } from './toolbar-spot'

const base = { height: 40, areaHeight: 600, gap: 12, clearance: 0 }

describe('toolbarSpot', () => {
  it('goes above the selection when it fits there', () => {
    expect(toolbarSpot({ ...base, top: 200, bottom: 300 })).toEqual({ top: 148, below: false })
  })

  it('goes below when there is no room above but room below', () => {
    expect(toolbarSpot({ ...base, top: 20, bottom: 100 })).toEqual({ top: 112, below: true })
  })

  it('is pinned inside the top edge when neither side fits (a chart that fills the page)', () => {
    expect(toolbarSpot({ ...base, top: 0, bottom: 590 })).toEqual({ top: 12, below: true })
  })

  it('keeps the rotate-handle clearance above the selection', () => {
    expect(toolbarSpot({ ...base, top: 100, bottom: 200, clearance: 52 })).toEqual({ top: 212, below: true })
  })
})
