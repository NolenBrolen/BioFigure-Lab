import { afterEach, describe, expect, it } from 'vitest'

import { Picture } from './picture'
import { setPictureSource } from './uploads/picture-cache'

afterEach(() => setPictureSource(undefined))

const saved = {
  type: 'Picture',
  src: 'blob:http://localhost/abc',
  uploadId: 'hash1',
  uploadType: 'png',
  naturalWidth: 40,
  naturalHeight: 20,
  width: 40,
  height: 20,
  cropX: 5,
  cornerRadius: 3,
}

describe('a picture on the page', () => {
  it('is saved with its upload id and settings only, never the bytes or a web address', async () => {
    const picture = await Picture.fromObject(saved)
    const data = picture.toObject()
    expect(data).toMatchObject({ uploadId: 'hash1', uploadType: 'png', naturalWidth: 40, naturalHeight: 20, cornerRadius: 3, cropX: 5, src: '' })
    expect(JSON.stringify(data)).not.toContain('blob:')
    expect(JSON.stringify(data)).not.toContain('data:')
  })

  it('stays on the page as a gray box with all its settings when its upload is not on this device, so saving again loses nothing', async () => {
    setPictureSource({ element: () => Promise.resolve(undefined), file: () => Promise.resolve(undefined) })
    const picture = await Picture.fromObject(saved)
    expect(picture.uploadId).toBe('hash1')
    const again = picture.toObject()
    expect(again).toMatchObject({ uploadId: 'hash1', cropX: 5, cornerRadius: 3, naturalWidth: 40 })
    expect(picture._toSVG().join('')).toContain('fill="#e4e4e7"')
  })
})
