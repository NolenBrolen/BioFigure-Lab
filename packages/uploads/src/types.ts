import texts from '@biofigure-lab/i18n/locales/en/uploads.json'

/** What a picture can be after the intake checks. */
export type UploadType = 'png' | 'jpeg' | 'webp' | 'svg'

export const MIME_OF: Record<UploadType, string> = {
  png: 'image/png',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  svg: 'image/svg+xml',
}

/** Why a picture was refused: a key in the `uploads` translations (`packages/i18n/locales/en/uploads.json`). */
export type RefusalCode = keyof typeof texts
export type RefusalParams = Record<string, string | number>

/**
 * A refused file: `message` is the English text. `code` and `params` (not listed when the object is compared or
 * copied) say which `uploads` text it is, so it can be shown in the person's language.
 */
export type Refusal = { ok: false; message: string; readonly code?: RefusalCode; readonly params?: RefusalParams }

/** A refusal for the text behind `code`. Reads the English file only, so it also runs where i18next doesn't. */
export function refusal(code: RefusalCode, params?: RefusalParams): Refusal {
  const message = texts[code].replace(/\{\{(\w+)\}\}/g, (_, name: string) => String(params?.[name] ?? ''))
  const result: Refusal = { ok: false, message }
  Object.defineProperty(result, 'code', { value: code })
  if (params) Object.defineProperty(result, 'params', { value: params })
  return result
}
