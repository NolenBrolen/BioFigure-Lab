import type { UploadStore } from '../storage'

export type UrlMaker = { createObjectURL: (blob: Blob) => string; revokeObjectURL: (url: string) => void }

export class UploadUrls {
  private readonly urls = new Map<string, string>()
  private readonly store: UploadStore
  private readonly maker: UrlMaker

  constructor(store: UploadStore, maker: UrlMaker = URL) {
    this.store = store
    this.maker = maker
  }

  async url(id: string): Promise<string | undefined> {
    const known = this.urls.get(id)
    if (known) return known
    const row = await this.store.get(id)
    if (!row) return undefined
    const made = this.maker.createObjectURL(row.preview ?? row.blob)
    const winner = this.urls.get(id)
    if (winner) {
      this.maker.revokeObjectURL(made)
      return winner
    }
    this.urls.set(id, made)
    return made
  }

  async remove(id: string): Promise<void> {
    await this.store.remove(id)
    this.revoke(id)
  }

  revoke(id: string): void {
    const url = this.urls.get(id)
    if (url) this.maker.revokeObjectURL(url)
    this.urls.delete(id)
  }

  revokeAll(): void {
    for (const id of [...this.urls.keys()]) this.revoke(id)
  }
}
