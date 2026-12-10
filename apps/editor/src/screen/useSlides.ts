import { t } from '@biofigure-lab/i18n'
import { useToast } from '@biofigure-lab/ui/components/toast/Toast'
import { useCallback, useRef, useState } from 'react'

import { FigureCanvas, samePage } from '../editor/FigureCanvas'
import { nextChange, type History, type PageDims, type PageStep } from '../editor/history'
import { letterContexts, newSlideCanvas, type LetterContext } from '../editor/panel-letters'
import { oneSlide, type Slide } from '../editor/storage'
import { newId } from '../editor/new-id'

type SlideStep =
  | { kind: 'add'; id: string; at: number; from: string; index: number; slide?: Slide }
  | { kind: 'move'; id: string; at: number; from: number; to: number }
type SlideSteps = { done: SlideStep[]; undone: SlideStep[] }
const NO_STEPS: SlideSteps = { done: [], undone: [] }

type CanvasChanges = { undoAt: number; redoAt: number }

function slideUndo(steps: SlideSteps, slides: Slide[], canvas: CanvasChanges, editedAt: (id: string) => number): SlideStep | undefined {
  const step = steps.done.findLast((each) => slides.some((slide) => slide.id === each.id))
  if (!step || step.at < canvas.undoAt) return undefined
  if (step.kind === 'add' && (slides.length === 1 || step.at < editedAt(step.id))) return undefined
  return step
}

function slideRedo(steps: SlideSteps, slides: Slide[], canvas: CanvasChanges): SlideStep | undefined {
  const step = steps.undone.at(-1)
  if (!step || step.at < canvas.redoAt || step.at < canvas.undoAt) return undefined
  if (step.kind === 'move' && !slides.some((slide) => slide.id === step.id)) return undefined
  return step
}

export function useSlides(initial: Slide[], figure: FigureCanvas | null) {
  const toasts = useToast()
  const [slides, setSlidesState] = useState(initial)
  const [currentId, setCurrentIdState] = useState(initial[0]?.id ?? '')
  const slidesRef = useRef(initial)
  const currentRef = useRef(initial[0]?.id ?? '')
  const histories = useRef(new Map<string, History>())
  const [steps, setStepsState] = useState(NO_STEPS)
  const stepsRef = useRef(NO_STEPS)
  const [leftAt, setLeftAt] = useState<ReadonlyMap<string, number>>(new Map())
  const queue = useRef(Promise.resolve())

  const setSlides = (list: Slide[]) => {
    slidesRef.current = list
    setSlidesState(list)
  }

  const setSteps = (next: SlideSteps) => {
    stepsRef.current = next
    setStepsState(next)
  }

  const withCurrent = useCallback(
    (list: Slide[] = slidesRef.current, thumbnail = false): Slide[] => {
      if (!figure || figure.loading) return list
      return list.map((slide) => {
        if (slide.id !== currentRef.current) return slide
        const canvas = figure.serialize()
        const clashCopy = canvas === slide.canvas ? slide.clashCopy : undefined
        return { ...slide, canvas, thumbnail: thumbnail ? figure.thumbnail() : slide.thumbnail, clashCopy }
      })
    },
    [figure],
  )

  const withPicture = useCallback(
    (list: Slide[]): Slide[] => (figure && !figure.loading ? list.map((slide) => (slide.id === currentRef.current ? { ...slide, thumbnail: figure.thumbnail() } : slide)) : list),
    [figure],
  )

  const switchTo = async (targetId: string | ((list: Slide[]) => string), change: (list: Slide[]) => Slide[] = (list) => list) => {
    if (!figure) return
    const leaving = currentRef.current
    const next = change(withCurrent(slidesRef.current, true))
    const target = typeof targetId === 'string' ? targetId : targetId(next)
    setSlides(next)
    const slide = next.find((item) => item.id === target)
    if (!slide) return
    if (target === leaving) return reletter(next)
    currentRef.current = target
    setCurrentIdState(target)
    const left = await figure.showSlide(slide.canvas, histories.current.get(target), lettersOf(next, target))
    histories.current.set(leaving, left)
    histories.current.delete(target)
    setLeftAt((before) => new Map(before).set(leaving, left.undoAt))
  }

  const show = (targetId: string | ((list: Slide[]) => string), change?: (list: Slide[]) => Slide[]) => {
    if (!figure) return
    queue.current = queue.current.then(() => switchTo(targetId, change))
  }

  const indexOf = (list: Slide[], id: string) => list.findIndex((slide) => slide.id === id)

  const lettersOf = (list: Slide[], id: string) => letterContexts(list.map((slide) => slide.canvas)).at(indexOf(list, id))

  const reletter = (list: Slide[]) => {
    const letters = lettersOf(list, currentRef.current)
    if (letters) figure?.setLetterStart(letters)
  }

  const record = (step: SlideStep) => setSteps({ done: [...stepsRef.current.done, step], undone: [] })

  const insert = (list: Slide[], index: number, slide: Slide) => {
    record({ kind: 'add', id: slide.id, at: nextChange(), from: currentRef.current, index })
    return list.toSpliced(index, 0, slide)
  }

  const add = () => {
    const slide = oneSlide()
    show(slide.id, (list) => insert(list, indexOf(list, currentRef.current) + 1, { ...slide, canvas: newSlideCanvas(list.at(indexOf(list, currentRef.current))?.canvas) }))
  }

  const duplicate = (id: string) => {
    const copyId = newId()
    show(copyId, (list) => {
      const original = list[indexOf(list, id)]
      return original ? insert(list, indexOf(list, id) + 1, { ...original, id: copyId }) : list
    })
  }

  const place = (id: string, index: number) => {
    const list = slidesRef.current
    const slide = list[indexOf(list, id)]
    if (!slide) return
    const moved = list.filter((item) => item.id !== id).toSpliced(index, 0, slide)
    setSlides(moved)
    reletter(moved)
  }

  const move = (id: string, index: number) => {
    const from = indexOf(slidesRef.current, id)
    if (from < 0 || from === index) return
    record({ kind: 'move', id, at: nextChange(), from, to: index })
    place(id, index)
  }

  const undo = () => {
    if (!figure) return
    queue.current = queue.current.then(async () => {
      const showing = currentRef.current
      const step = slideUndo(stepsRef.current, slidesRef.current, figure, (id) => (id === showing ? figure.undoAt : (histories.current.get(id)?.undoAt ?? 0)))
      if (!step) {
        figure.undo()
        return figure.whenRestored()
      }
      const done = stepsRef.current.done.filter((other) => other !== step)
      let removed: Slide | undefined
      if (step.kind === 'move') place(step.id, step.from)
      else {
        const target = (list: Slide[]) => {
          if (showing !== step.id) return showing
          return list.some((slide) => slide.id === step.from) ? step.from : (list[Math.max(0, step.index - 1)]?.id ?? showing)
        }
        await switchTo(target, (list) => {
          removed = list[indexOf(list, step.id)]
          return list.filter((slide) => slide.id !== step.id)
        })
      }
      const undone: SlideStep = step.kind === 'add' ? { ...step, at: nextChange(), slide: removed } : { ...step, at: nextChange() }
      setSteps({ done, undone: [...stepsRef.current.undone, undone] })
    })
  }

  const redo = () => {
    if (!figure) return
    queue.current = queue.current.then(async () => {
      const step = slideRedo(stepsRef.current, slidesRef.current, figure)
      if (!step) {
        figure.redo()
        return figure.whenRestored()
      }
      const undone = stepsRef.current.undone.slice(0, -1)
      if (step.kind === 'move') place(step.id, step.to)
      else {
        const { slide } = step
        if (!slide) return
        await switchTo(slide.id, (list) => list.toSpliced(Math.min(step.index, list.length), 0, slide))
      }
      setSteps({ done: [...stepsRef.current.done, { ...step, at: nextChange() }], undone })
    })
  }

  const canUndo = (canvas: CanvasChanges & { canUndo: boolean }) =>
    canvas.canUndo || slideUndo(steps, slides, canvas, (id) => (id === currentId ? canvas.undoAt : (leftAt.get(id) ?? 0))) !== undefined
  const canRedo = (canvas: CanvasChanges & { canRedo: boolean }) => canvas.canRedo || slideRedo(steps, slides, canvas) !== undefined

  const remove = (id: string) => {
    const index = indexOf(slidesRef.current, id)
    if (index < 0 || slidesRef.current.length === 1) return
    let removed: Slide | undefined
    const take = (list: Slide[]) => {
      removed = list[indexOf(list, id)]
      return list.filter((slide) => slide.id !== id)
    }
    if (id === currentRef.current) {
      show((list) => list[Math.min(index, list.length - 1)]?.id ?? '', take)
    } else {
      const rest = take(slidesRef.current)
      setSlides(rest)
      const letters = lettersOf(rest, currentRef.current)
      if (letters) figure?.setLetterStart(letters)
    }
    const toastId = toasts.add({
      title: t('toast.slideDeleted'),
      actionProps: {
        children: t('toast.undo'),
        onClick: () => {
          toasts.close(toastId)
          queue.current = queue.current.then(() => {
            const slide = removed
            if (slide) show(slide.id, (list) => list.toSpliced(Math.min(index, list.length), 0, slide))
          })
        },
      },
    })
  }

  const step = (by: 1 | -1) => {
    const next = slidesRef.current[indexOf(slidesRef.current, currentRef.current) + by]
    if (next) show(next.id)
  }

  const enqueue = (job: () => Promise<void>): Promise<void> => {
    const done = queue.current.then(job)
    queue.current = done.catch(() => undefined)
    return done
  }

  const update = (changed: Slide[]) => {
    const byId = new Map(changed.map((slide) => [slide.id, slide]))
    setSlides(slidesRef.current.map((slide) => byId.get(slide.id) ?? slide))
  }

  const resizeHidden = async (slide: Slide, from: PageDims, to: PageDims, letters?: LetterContext): Promise<Slide> => {
    const resized = await FigureCanvas.resizeSaved(slide.canvas, histories.current.get(slide.id), from, to, letters)
    histories.current.set(slide.id, resized.history)
    return slide.canvas ? { ...slide, canvas: resized.canvas, thumbnail: resized.thumbnail } : slide
  }

  const resizePage = (to: PageDims): Promise<void> =>
    enqueue(async () => {
      if (!figure) return
      const from = figure.page
      if (samePage(from, to)) return
      const before = withCurrent(slidesRef.current)
      const showing = currentRef.current
      await figure.resizePage(to)
      const contexts = letterContexts(before.map((slide) => slide.canvas))
      update(
        await Promise.all(
          before.map(async (slide, i) => (slide.id === showing ? { ...slide, canvas: figure.serialize(), thumbnail: figure.thumbnail() } : resizeHidden(slide, from, to, contexts.at(i)))),
        ),
      )
    })

  const followPageStep = (step: PageStep, direction: 'undo' | 'redo'): Promise<void> => {
    const [from, to] = direction === 'undo' ? [step.to, step.from] : [step.from, step.to]
    const showing = currentRef.current
    return enqueue(async () => {
      const list = slidesRef.current
      const contexts = letterContexts(list.map((slide) => slide.canvas))
      update(
        await Promise.all(
          list.map(async (slide, i) => {
            if (slide.id === showing) return slide
            const history = histories.current.get(slide.id)
            const next = direction === 'undo' ? history?.undoResize : history?.redoResize
            if (!history || !next || !samePage(next.from, step.from) || !samePage(next.to, step.to)) return resizeHidden(slide, from, to, contexts.at(i))
            const state = direction === 'undo' ? history.undo() : history.redo()
            if (!state || !slide.canvas) return slide
            return { ...slide, canvas: state, thumbnail: await FigureCanvas.pictureOf(state, to, contexts.at(i)) }
          }),
        ),
      )
    })
  }

  const refresh = (list: Slide[]) => {
    const same = list.length === slidesRef.current.length && list.every((slide, i) => slide.id === slidesRef.current[i]?.id)
    if (same) setSlides(list)
  }

  const applyFromSync = (take: (current: Slide[]) => Slide[]): Promise<Slide[]> => {
    const done = queue.current.then(async () => {
      if (!figure) return slidesRef.current
      const list = take(withCurrent(slidesRef.current))
      const before = new Map(slidesRef.current.map((slide) => [slide.id, slide.canvas]))
      for (const slide of list) if (before.get(slide.id) !== slide.canvas) histories.current.delete(slide.id)
      if (list.map((slide) => slide.id).join() !== slidesRef.current.map((slide) => slide.id).join()) setSteps(NO_STEPS)
      const showing = currentRef.current
      const incoming = list.find((slide) => slide.id === showing)
      let next = list
      if (!incoming) {
        const first = list[0]
        setSlides(list)
        if (first) {
          currentRef.current = first.id
          setCurrentIdState(first.id)
          await figure.showSlide(first.canvas, histories.current.get(first.id), lettersOf(list, first.id))
          histories.current.delete(first.id)
          const loaded = figure.serialize()
          return list.map((slide) => (slide.id === first.id ? { ...slide, canvas: loaded } : slide))
        }
        return list
      }
      if (incoming.canvas !== before.get(showing) && incoming.canvas !== figure.serialize()) {
        await figure.showSlide(incoming.canvas, undefined, lettersOf(next, showing))
        const loaded = figure.serialize()
        next = list.map((slide) => (slide.id === showing ? { ...slide, canvas: loaded } : slide))
      }
      setSlides(next)
      const letters = lettersOf(next, showing)
      if (letters) figure.setLetterStart(letters)
      return next
    })
    queue.current = done.then(
      () => undefined,
      () => undefined,
    )
    return done
  }

  return { slides, currentId, withCurrent, withPicture, refresh, select: (id: string) => show(id), add, duplicate, move, remove, step, undo, redo, canUndo, canRedo, resizePage, followPageStep, applyFromSync }
}
