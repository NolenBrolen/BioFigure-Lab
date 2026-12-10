import type { SyncState } from '@biofigure-lab/ui/components/sync-status/SyncStatus'
import type { ComponentType, ReactNode } from 'react'

import type { OpenStore } from '../editor/figure-stores'
import type { LibraryIcon } from '../editor/icon-library'
import type { Figure, FigureStore } from '../editor/storage'

export type Figures = OpenStore & {
  key: string
  signedIn: boolean
}

export type Feedback = {
  open?: (icon?: LibraryIcon) => void
  dialog: ReactNode
}

export type FigureSync = {
  status?: Exclude<SyncState, 'local' | 'blocked'>
  retry?: () => void
  deviceName?: string
  otherDeviceName?: string
}

export type FigureSharing = {
  open?: () => void
  dialog: ReactNode
  presence: ReactNode
  you?: ReactNode
}

export type SlideHistory = {
  toggle?: () => void
  open: boolean
  panel: ReactNode
  preview: { canvas: string | undefined; label: string } | null
}

export type Site = {
  useFigures: () => Figures
  useScreen: (showStart: () => void, screens: FigureScreens) => ReactNode
  AccountControl: ComponentType | null
  useFeedback: () => Feedback
  Provider: ComponentType<{ store: FigureStore; children: ReactNode }>
  StartBanner: ComponentType | null
  useFigureSync: (figureId: string, store: FigureStore, selectSlide: (slideId: string) => void) => FigureSync
  useFigureSharing: (figure: Pick<Figure, 'id' | 'name' | 'access'>, store: FigureStore, onLeft: () => void) => FigureSharing
  useSlideHistory: (
    figure: Pick<Figure, 'id' | 'access'>,
    slide: { id: string; number: number },
    actions: { putBack: (canvas: string | undefined) => Promise<void>; undo: () => void; canvasBusy?: () => boolean },
  ) => SlideHistory
  SharedFigures: SharedFigures | null
  arena: ArenaSite | null
}

export type ArenaSite = {
  Page: ComponentType<{ onRunChange?: (inRun: boolean) => void }>
  useSummary: (refresh: unknown) => { checked: number; total: number } | undefined
}

export type FigureScreens = {
  Editor: ComponentType<{ figure: Figure; store: FigureStore; onBack: () => void; onReload?: () => void }>
  Viewer: ComponentType<{ figure: Figure; store: FigureStore; onBack: () => void; onOpen: (id: string) => void; copyStore?: FigureStore }>
}

export type FigureFilter = 'all' | 'mine' | 'shared'

export type SharedFigures = {
  Filter: ComponentType<{ figures: Figure[]; value: FigureFilter; onValueChange: (value: FigureFilter) => void }>
  Faces: ComponentType<{ figure: Figure }>
  ShareDialog: ComponentType<{ figure: Figure; store: FigureStore; open: boolean; onOpenChange: (open: boolean) => void }>
  leave: (figure: Figure, store: FigureStore) => Promise<void>
}
