import { LanguageMenu } from '@biofigure-lab/ui/components/language-menu/LanguageMenu'

import { storeFor } from '../editor/figure-stores'
import type { Site } from './types'

export const noSite: Site = {
  useFigures: () => ({ ...storeFor(), key: '', signedIn: false }),
  useScreen: () => null,
  AccountControl: () => <LanguageMenu look="text" />,
  useFeedback: () => ({ dialog: null }),
  Provider: ({ children }) => children,
  StartBanner: null,
  useFigureSync: () => ({}),
  useFigureSharing: () => ({ dialog: null, presence: null }),
  useSlideHistory: () => ({ open: false, panel: null, preview: null }),
  SharedFigures: null,
  arena: null,
}
