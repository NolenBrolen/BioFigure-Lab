/** Safari clears a site's data after a week without a visit; Firefox asks permission with a prompt, while Chrome, Edge and Safari decide silently. */

export type PersistApi = Pick<StorageManager, 'persisted' | 'persist'>

export const REFUSED_KEY = 'biofigure-lab:keep-data-refused'
export const ASK_AGAIN_AFTER = 30 * 24 * 60 * 60 * 1000

type Memory = Pick<Storage, 'getItem' | 'setItem'>

export type KeepDataResult = 'kept' | 'granted' | 'refused' | 'unsupported' | 'skipped'

type Options = {
  api?: PersistApi | undefined
  memory?: Memory | undefined
  now?: () => number
}

export async function keepBrowserData({ api = defaultApi(), memory = defaultMemory(), now = Date.now }: Options = {}): Promise<KeepDataResult> {
  if (typeof api?.persisted !== 'function' || typeof api.persist !== 'function') return 'unsupported'
  try {
    if (await api.persisted()) return 'kept'
    const refusedAt = Number(read(memory))
    if (refusedAt && now() - refusedAt < ASK_AGAIN_AFTER) return 'skipped'
    if (await api.persist()) return 'granted'
    write(memory, String(now()))
    return 'refused'
  } catch {
    return 'unsupported'
  }
}

let asked: Promise<KeepDataResult> | undefined

export function keepBrowserDataOnce(options?: Options): Promise<KeepDataResult> {
  asked ??= keepBrowserData(options)
  return asked
}

export function resetKeepDataOnce(): void {
  asked = undefined
}

function defaultApi(): PersistApi | undefined {
  return typeof navigator === 'undefined' ? undefined : navigator.storage
}

function defaultMemory(): Memory | undefined {
  try {
    return globalThis.localStorage
  } catch {
    return undefined
  }
}

function read(memory: Memory | undefined): string | null | undefined {
  try {
    return memory?.getItem(REFUSED_KEY)
  } catch {
    return undefined
  }
}

function write(memory: Memory | undefined, value: string): void {
  try {
    memory?.setItem(REFUSED_KEY, value)
  } catch {}
}
