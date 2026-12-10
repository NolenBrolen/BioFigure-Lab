import type { FigureFile } from '../templates/templates'
import type { FigureStore } from './storage'

export const EXAMPLE_FLAG = 'biofigure-lab:example-added'
export const EXAMPLE_ID = 'example-figure'

type FlagStorage = Pick<Storage, 'getItem' | 'setItem'>

export async function seedExampleOnce(
  store: FigureStore,
  load: () => Promise<FigureFile>,
  name: string,
  storage: FlagStorage | undefined = globalThis.localStorage,
): Promise<void> {
  try {
    if (!storage || storage.getItem(EXAMPLE_FLAG)) return
    storage.setItem(EXAMPLE_FLAG, '1')
  } catch {
    return
  }
  if ((await store.list()).length > 0) return
  await store.createFrom({ ...(await load()), name }, EXAMPLE_ID)
}
