import { IDBFactory, IDBKeyRange } from 'fake-indexeddb'
import { describe, expect, it, vi } from 'vitest'

import { createStoreRegistry, figureDbName } from './figure-stores'
import { FigureStore } from './storage'

const make = (name: string) => new FigureStore({ indexedDB: new IDBFactory(), IDBKeyRange }, Date.now, name)

describe('the figure stores', () => {
  it('uses the original database without an account and one database per account', () => {
    expect(figureDbName()).toBe('biofigure-lab')
    expect(figureDbName(null)).toBe('biofigure-lab')
    expect(figureDbName('a1')).not.toBe(figureDbName('a2'))
    expect(figureDbName('a1')).not.toBe(figureDbName())
  })

  it('sets up older saved work and the example only for the no-account database', async () => {
    const prepare = vi.fn(() => Promise.resolve())
    const open = createStoreRegistry(make, prepare)
    await open().ready
    await open('a1').ready
    expect(prepare).toHaveBeenCalledTimes(1)
  })

  it('makes a store once and finds it again after signing out and in', () => {
    const open = createStoreRegistry(make, () => Promise.resolve())
    const first = open('a1').store
    open()
    expect(open('a1').store).toBe(first)
  })
})
