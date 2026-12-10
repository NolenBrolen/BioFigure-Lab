import { t } from '@biofigure-lab/i18n'
import type { Refusal, UploadType } from '@biofigure-lab/uploads/types'

export { MIME_OF, refusal, type Refusal, type UploadType } from '@biofigure-lab/uploads/types'

export const refusalText = (refused: Refusal): string =>
  refused.code ? t(refused.code, { ns: 'uploads', ...refused.params }) : refused.message

export type Upload = {
  id: string
  name: string
  type: UploadType
  width: number
  height: number
  size: number
  blob: Blob
  preview?: Blob
}
