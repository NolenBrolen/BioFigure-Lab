// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest'

import { bytesOf, makeJpeg, makePng, makeWebp, textChunk } from '@biofigure-lab/uploads/fixtures'
import { type Decoded, type PrepareDeps, prepareUpload } from './prepare-upload'

const blobOf = (bytes: Uint8Array | string, type = 'application/octet-stream') => new Blob([typeof bytes === 'string' ? bytes : (bytes as BlobPart)], { type })

function fakeDeps(size = { width: 4, height: 4 }): PrepareDeps & { decode: ReturnType<typeof vi.fn>; encode: ReturnType<typeof vi.fn>; makePreview: ReturnType<typeof vi.fn> } {
  return {
    decode: vi.fn((): Promise<Decoded> => Promise.resolve({ ...size, close: () => {} })),
    encode: vi.fn(() => Promise.resolve(new Blob(['re-encoded'], { type: 'image/jpeg' }))),
    makePreview: vi.fn(() => Promise.resolve(new Blob(['preview'], { type: 'image/webp' }))),
  }
}

describe('preparing an upload', () => {
  it('gives the same id to the same picture, however it is named or what notes it carries', async () => {
    const a = await prepareUpload(blobOf(makePng()), 'one.png', fakeDeps())
    const b = await prepareUpload(blobOf(makePng(4, 4, { extra: [textChunk('Comment', 'x')], after: bytesOf('tail') })), 'two.png', fakeDeps())
    expect(a.ok && b.ok).toBe(true)
    if (!a.ok || !b.ok) return
    expect(a.upload.id).toMatch(/^[0-9a-f]{64}$/)
    expect(b.upload.id).toBe(a.upload.id)
    expect(a.upload).toMatchObject({ type: 'png', width: 4, height: 4, name: 'one.png', size: makePng().length })
    expect(a.upload.blob.type).toBe('image/png')
    expect(a.upload.preview).toBeUndefined()
  })

  it('refuses what is not a picture, a file too big, or one that will not decode, with a plain message', async () => {
    const deps = fakeDeps()
    const html = await prepareUpload(blobOf('<html></html>', 'image/png'), 'page.png', deps)
    expect(html).toEqual({ ok: false, message: "This file isn't a picture. Use PNG, JPEG, WebP or SVG." })
    const bomb = await prepareUpload(blobOf(makePng(20000, 20000)), 'bomb.png', deps)
    expect(bomb.ok).toBe(false)
    expect(deps.decode).not.toHaveBeenCalled() // refused before decoding
    const big = await prepareUpload(blobOf(new Uint8Array(26 * 1024 * 1024)), 'big.png', deps)
    expect(big).toEqual({ ok: false, message: 'This file is 26 MB; the limit is 25 MB.' })
    const broken = fakeDeps()
    broken.decode.mockRejectedValue(new Error('bad data'))
    expect(await prepareUpload(blobOf(makePng()), 'broken.png', broken)).toEqual({ ok: false, message: "This picture couldn't be opened. It may be damaged." })
  })

  it('draws a turned JPEG upright again, and makes a preview only for big pictures', async () => {
    const turned = fakeDeps({ width: 3000, height: 2000 })
    const result = await prepareUpload(blobOf(makeJpeg(2000, 3000, { orientation: 6 })), 'photo.jpg', turned)
    expect(turned.encode).toHaveBeenCalledWith(expect.anything(), 'image/jpeg', 0.95)
    expect(turned.makePreview).toHaveBeenCalledWith(expect.anything(), 2048, 1365)
    expect(result.ok && result.upload).toMatchObject({ type: 'jpeg', width: 3000, height: 2000, size: 're-encoded'.length })
    expect(result.ok && result.upload.preview?.type).toBe('image/webp')

    const plain = fakeDeps()
    await prepareUpload(blobOf(makeWebp()), 'small.webp', plain)
    expect(plain.encode).not.toHaveBeenCalled()
    expect(plain.makePreview).not.toHaveBeenCalled()
  })

  it('cleans an SVG, and the id is the hash of the clean text', async () => {
    const dirty = '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="10"><script>alert(1)</script><rect width="5" height="5"/></svg>'
    const result = await prepareUpload(blobOf(dirty, 'image/svg+xml'), 'logo.svg', fakeDeps())
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.upload).toMatchObject({ type: 'svg', width: 20, height: 10 })
    expect(result.upload.blob.type).toBe('image/svg+xml')
    const again = await prepareUpload(blobOf(dirty.replace('alert(1)', 'alert(2)'), 'image/svg+xml'), 'logo2.svg', fakeDeps())
    expect(again.ok && again.upload.id).toBe(result.upload.id)
  })
})
