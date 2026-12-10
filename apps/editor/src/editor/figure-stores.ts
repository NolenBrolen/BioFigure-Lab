import { seedExampleOnce } from './example-seed'
import { FigureStore } from './storage'
import { EXAMPLE_NAME, loadExample } from '../templates/templates'

const NO_ACCOUNT_DB = 'biofigure-lab'

export function figureDbName(accountId?: string | null): string {
  return accountId ? `${NO_ACCOUNT_DB}-account-${accountId}` : NO_ACCOUNT_DB
}

export type OpenStore = {
  store: FigureStore
  ready: Promise<unknown>
}

const prepareNoAccount = (store: FigureStore) => store.moveOldFigure().then(() => seedExampleOnce(store, loadExample, EXAMPLE_NAME))

export function createStoreRegistry(
  make: (name: string) => FigureStore = (name) => new FigureStore(undefined, Date.now, name),
  prepare: (store: FigureStore) => Promise<unknown> = prepareNoAccount,
) {
  const stores = new Map<string, OpenStore>()
  return (accountId?: string | null): OpenStore => {
    const name = figureDbName(accountId)
    let open = stores.get(name)
    if (!open) {
      const store = make(name)
      const ready = accountId ? Promise.resolve() : prepare(store).catch(() => undefined)
      open = { store, ready }
      stores.set(name, open)
    }
    return open
  }
}

export const storeFor = createStoreRegistry()
