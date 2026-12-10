import { t } from '@biofigure-lab/i18n'
import { checkFile, DAMAGED, MAX_BYTES, sizeRefusal } from '@biofigure-lab/uploads/file-check'
import { hashBytes } from './hash'
import { stripMetadata } from '@biofigure-lab/uploads/strip-metadata'
import { cleanSvg } from './svg-clean'
import { MIME_OF, type Refusal, type Upload } from './types'

export const PREVIEW_SIDE = 2048

export type Decoded = { width: number; height: number; close?: () => void }

export type PrepareDeps = {
  decode: (blob: Blob) => Promise<Decoded>
  encode: (picture: Decoded, mime: string, quality: number) => Promise<Blob>
  makePreview: (picture: Decoded, width: number, height: number) => Promise<Blob | undefined>
}

export type PrepareResult = { ok: true; upload: Upload } | Refusal

const cleanName = (name: string) => {
  const trimmed = [...name].filter((c) => c.charCodeAt(0) >= 32 && c.charCodeAt(0) !== 127).join('').trim().slice(0, 200)
  return trimmed || t('names.picture', { ns: 'canvas' })
}

export const browserDeps: PrepareDeps = {
  decode: (blob) => createImageBitmap(blob),
  encode: async (picture, mime, quality) => {
    const canvas = drawn(picture as ImageBitmap, picture.width, picture.height)
    return toBlob(canvas, mime, quality)
  },
  makePreview: async (picture, width, height) => toBlob(drawn(picture as ImageBitmap, width, height), 'image/webp', 0.85),
}

function drawn(bitmap: ImageBitmap, width: number, height: number): OffscreenCanvas | HTMLCanvasElement {
  const canvas = typeof OffscreenCanvas === 'function' ? new OffscreenCanvas(width, height) : Object.assign(document.createElement('canvas'), { width, height })
  const context = canvas.getContext('2d') as CanvasRenderingContext2D | null
  if (!context) throw new Error('No canvas')
  context.drawImage(bitmap, 0, 0, width, height)
  return canvas
}

function toBlob(canvas: OffscreenCanvas | HTMLCanvasElement, mime: string, quality: number): Promise<Blob> {
  if ('convertToBlob' in canvas) return canvas.convertToBlob({ type: mime, quality })
  return new Promise((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('No picture'))), mime, quality))
}

async function readBytes(blob: Blob): Promise<Uint8Array> {
  return new Uint8Array(await blob.arrayBuffer())
}

export async function prepareUpload(file: Blob, name: string, deps: PrepareDeps = browserDeps): Promise<PrepareResult> {
  try {
    const tooBig = sizeRefusal(file.size)
    if (tooBig) return tooBig
    const bytes = await readBytes(file)
    const found = checkFile(bytes)
    if (!found.ok) return found

    if (found.type === 'svg') {
      const clean = cleanSvg(new TextDecoder().decode(bytes))
      if (!clean.ok) return clean
      const out = new TextEncoder().encode(clean.svg)
      if (out.length > MAX_BYTES) return sizeRefusal(out.length)!
      return {
        ok: true,
        upload: {
          id: hashBytes(out),
          name: cleanName(name),
          type: 'svg',
          width: clean.width,
          height: clean.height,
          size: out.length,
          blob: new Blob([out], { type: MIME_OF.svg }),
        },
      }
    }

    const stripped = stripMetadata(bytes, found.type)
    if (!stripped.ok) return stripped
    let final: Uint8Array | Blob = stripped.bytes
    const mime = MIME_OF[found.type]

    let picture: Decoded
    try {
      picture = await deps.decode(new Blob([stripped.bytes as BlobPart], { type: mime }))
    } catch {
      return DAMAGED
    }
    try {
      // The decoder's size is the one that counts (a turned photo swaps its sides).
      const { width, height } = picture
      if (!(width > 0 && height > 0)) return DAMAGED
      if (stripped.orientation !== undefined) {
        // Turn the pixels upright and save them again, so the picture stays right without its EXIF note.
        final = await deps.encode(picture, mime, 0.95)
      }
      const finalBytes = final instanceof Uint8Array ? final : await readBytes(final)
      if (finalBytes.length > MAX_BYTES) return sizeRefusal(finalBytes.length)!

      let preview: Blob | undefined
      if (Math.max(width, height) > PREVIEW_SIDE) {
        const scale = PREVIEW_SIDE / Math.max(width, height)
        preview = await deps.makePreview(picture, Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale)))
      }
      return {
        ok: true,
        upload: {
          id: hashBytes(finalBytes),
          name: cleanName(name),
          type: found.type,
          width,
          height,
          size: finalBytes.length,
          blob: new Blob([finalBytes as BlobPart], { type: mime }),
          ...(preview && { preview }),
        },
      }
    } finally {
      picture.close?.()
    }
  } catch {
    return DAMAGED
  }
}
