import { tFor } from '@biofigure-lab/i18n'
import type { MenuSection } from '@biofigure-lab/ui/components/menu/Menu'
import type { useToast } from '@biofigure-lab/ui/components/toast/Toast'
import { Unlink } from 'lucide-react'

import type { SequenceActions } from '../editor/canvas-actions'
import type { FigureCanvas, SelectionInfo } from '../editor/FigureCanvas'

const tp = tFor('properties')

type Toasts = ReturnType<typeof useToast>

function undoToast(toasts: Toasts, figure: FigureCanvas, title: string): void {
  const toastId = toasts.add({
    title,
    actionProps: {
      children: tp('sequence.undo'),
      onClick: () => {
        toasts.close(toastId)
        figure.undo()
      },
    },
  })
}

export function detachSequenceWithUndo(toasts: Toasts, figure: FigureCanvas | null, what = tp('sequence.sequence')): void {
  if (figure?.detachSequence()) undoToast(toasts, figure, tp('sequence.detached', { name: what }))
}

let noRoomNotice: string | undefined

export function sayNoRoomForStep(toasts: Toasts): void {
  if (noRoomNotice) toasts.close(noRoomNotice)
  noRoomNotice = toasts.add({ title: tp('sequence.noRoom') })
}

export function removeStepWithUndo(toasts: Toasts, figure: FigureCanvas | null, index: number, name = tp('sequence.stepN', { n: index + 1 })): void {
  if (figure?.removeStep(index)) undoToast(toasts, figure, tp('sequence.removed', { name }))
}

export function setLigandWithUndo(toasts: Toasts, figure: FigureCanvas | null, on: boolean): void {
  if (figure?.setLigand(on) && !on) undoToast(toasts, figure, tp('sequence.ligandRemoved'))
}

export function detachTimelineWithUndo(toasts: Toasts, figure: FigureCanvas | null): void {
  if (figure?.detachTimeline()) undoToast(toasts, figure, tp('sequence.timelineDetached'))
}

export function removeEventWithUndo(toasts: Toasts, figure: FigureCanvas | null, index: number, shown: number): void {
  if (figure?.removeEvent(index)) undoToast(toasts, figure, tp('sequence.eventRemoved', { n: shown + 1 }))
}

export function removeEventKindWithUndo(toasts: Toasts, figure: FigureCanvas | null, kind: number, name: string): void {
  if (figure?.removeEventKind(kind)) undoToast(toasts, figure, tp('sequence.kindRemoved', { name: name || tp('sequence.kindN', { n: kind + 1 }) }))
}

export function sequenceActions(toasts: Toasts, figure: FigureCanvas): SequenceActions {
  return {
    makeRow: () => {
      const count = figure.makeRow()
      if (count > 0) undoToast(toasts, figure, tp('sequence.madeRow', { count }))
    },
    addStep: () => figure.addStep(),
    setDirection: (direction) => figure.setSequence({ direction }),
    detach: () => detachSequenceWithUndo(toasts, figure, figure.comparisonSelected() ? tp('sequence.comparison') : figure.abstractSelected() ? tp('sequence.graphicalAbstract') : tp('sequence.sequence')),
    swapSides: () => figure.swapSides(),
    addEvent: () => figure.addEvent(),
    detachTimeline: () => detachTimelineWithUndo(toasts, figure),
  }
}

export function withSequenceMenu(sections: MenuSection[], selection: SelectionInfo | null, toasts: Toasts, figure: FigureCanvas | null): MenuSection[] {
  if (selection?.kind === 'timeline' && selection.count === 1) {
    const timeline: MenuSection = { label: tp('sequence.timeline'), actions: [{ label: tp('sequence.detachTimeline'), icon: Unlink, onClick: () => detachTimelineWithUndo(toasts, figure) }] }
    return [...sections.slice(0, -1), timeline, ...sections.slice(-1)]
  }
  if (selection?.kind !== 'sequence' || selection.count !== 1) return sections
  const what = selection.comparison ? tp('sequence.comparison') : selection.name
  const sequence: MenuSection = { label: what, actions: [{ label: tp('sequence.detachWhat', { name: what.toLowerCase() }), icon: Unlink, onClick: () => detachSequenceWithUndo(toasts, figure, what) }] }
  return [...sections.slice(0, -1), sequence, ...sections.slice(-1)]
}
