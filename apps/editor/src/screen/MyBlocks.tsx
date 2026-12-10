import { useTranslation } from '@biofigure-lab/i18n/react'
import { Skeleton } from '@biofigure-lab/ui/components/skeleton/Skeleton'
import { useToast } from '@biofigure-lab/ui/components/toast/Toast'
import { cn } from '@biofigure-lab/ui/lib/cn'
import { X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

import { emitAppEvent } from '../app-events'
import type { FigureCanvas } from '../editor/FigureCanvas'
import type { SavedBlock, SavedBlockStore } from '../editor/storage'

const lastRead = new WeakMap<SavedBlockStore, SavedBlock[]>()

export function useSavedBlocks(store: SavedBlockStore): SavedBlock[] | undefined {
  const [blocks, setBlocks] = useState(() => lastRead.get(store))
  useEffect(() => {
    let current = true
    const load = () =>
      void store.list().then(
        (list) => {
          lastRead.set(store, list)
          if (current) setBlocks(list)
        },
        (error: unknown) => {
          if (current) throw error
        },
      )
    load()
    const stop = store.subscribe(load)
    return () => {
      current = false
      stop()
    }
  }, [store])
  return blocks
}

const DOUBLE_CLICK_MS = 250

function NameField({ name, onDone }: { name: string; onDone: (name: string | undefined) => void }) {
  const { t } = useTranslation()
  const input = useRef<HTMLInputElement>(null)
  const done = useRef(false)
  useEffect(() => {
    input.current?.focus()
    input.current?.select()
  }, [])
  const finish = (value: string | undefined) => {
    if (done.current) return
    done.current = true
    onDone(value)
  }
  return (
    <input
      ref={input}
      aria-label={t('myBlocks.blockName')}
      defaultValue={name}
      onBlur={(event) => finish(event.target.value)}
      onKeyDown={(event) => {
        if (event.key === 'Enter') finish(event.currentTarget.value)
        if (event.key === 'Escape') finish(undefined)
      }}
      className="h-7 min-w-0 flex-1 rounded-sm border border-ring bg-background px-1.5 text-sm outline-none"
    />
  )
}

function Picture({ svg }: { svg: string }) {
  return <span aria-hidden="true" className="flex h-10 w-14 shrink-0 items-center justify-center overflow-hidden rounded-sm border border-border bg-white p-1 dark:brightness-(--page-dim)" dangerouslySetInnerHTML={{ __html: svg }} />
}

type RowProps = {
  block: SavedBlock
  editing: boolean
  canPlace: boolean
  onPlace: () => void
  onEdit: () => void
  onRename: (name: string | undefined) => void
  onRemove: () => void
}

function Row({ block, editing, canPlace, onPlace, onEdit, onRename, onRemove }: RowProps) {
  const { t } = useTranslation()
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])
  if (editing) {
    return (
      <li className="flex items-center gap-2 rounded-md bg-muted p-1">
        <Picture svg={block.svg} />
        <NameField name={block.name} onDone={onRename} />
      </li>
    )
  }
  return (
    <li className="group flex items-center gap-1 rounded-md p-1 hover:bg-muted focus-within:bg-muted">
      <button
        type="button"
        disabled={!canPlace}
        title={t('myBlocks.add', { name: block.name })}
        onClick={(event) => {
          clearTimeout(timer.current)
          if (event.detail === 0) onPlace()
          else if (event.detail === 1) timer.current = setTimeout(onPlace, DOUBLE_CLICK_MS)
        }}
        onDoubleClick={() => {
          clearTimeout(timer.current)
          onEdit()
        }}
        className="flex min-w-0 flex-1 items-center gap-2 rounded-sm text-left focus-visible:outline-2 focus-visible:outline-ring"
      >
        <Picture svg={block.svg} />
        <span className="min-w-0 flex-1 truncate text-sm">{block.name}</span>
      </button>
      <button
        type="button"
        aria-label={t('myBlocks.delete', { name: block.name })}
        title={t('myBlocks.delete', { name: block.name })}
        onClick={onRemove}
        className={cn('grid size-6 shrink-0 place-items-center rounded-sm text-muted-foreground opacity-0 hover:bg-panel hover:text-foreground focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-ring group-focus-within:opacity-100 group-hover:opacity-100')}
      >
        <X aria-hidden="true" className="size-3.5" />
      </button>
    </li>
  )
}

export type MyBlocksSource = {
  store: SavedBlockStore
  fresh?: string | undefined
  onTake?: () => void
}

type Props = MyBlocksSource & { figure: FigureCanvas | null }

export function MyBlocks({ store, figure, fresh, onTake }: Props) {
  const { t } = useTranslation()
  const toasts = useToast()
  const blocks = useSavedBlocks(store)
  const [editing, setEditing] = useState<string>()
  useEffect(() => {
    if (!fresh) return
    setEditing(fresh)
    onTake?.()
  }, [fresh, onTake])

  const remove = async (id: string) => {
    const removed = await store.remove(id)
    if (!removed) return
    const toastId = toasts.add({
      title: t('myBlocks.deleted'),
      description: removed.name,
      actionProps: {
        children: t('myBlocks.undo'),
        onClick: () => {
          toasts.close(toastId)
          void store.restore(removed)
        },
      },
    })
  }

  return (
    <section aria-label={t('myBlocks.title')} aria-busy={blocks === undefined} className="col-span-2 flex flex-col pb-2">
      <h3 className="flex items-baseline gap-1.5 pt-1 pb-2 text-xs font-medium text-muted-foreground">
        {t('myBlocks.title')}
        {blocks !== undefined && blocks.length > 0 && <span className="text-[11px] opacity-70">{blocks.length}</span>}
      </h3>
      {blocks === undefined ? (
        <div className="p-1">
          <span className="sr-only">{t('myBlocks.loading')}</span>
          <Skeleton className="h-10 w-full" />
        </div>
      ) : blocks.length === 0 ? (
        <p className="rounded-md border border-dashed border-border-strong px-3 py-4 text-center text-xs leading-snug text-muted-foreground">{t('myBlocks.empty')}</p>
      ) : (
        <ul className="flex flex-col gap-0.5">
          {blocks.map((block) => (
            <Row
              key={block.id}
              block={block}
              editing={editing === block.id}
              canPlace={figure !== null}
              onPlace={() => {
                if (!figure) return
                void figure.placeSavedBlock(block.objects).then(() => emitAppEvent({ name: 'block_used', value: 'saved' }))
              }}
              onEdit={() => setEditing(block.id)}
              onRename={(name) => {
                setEditing(undefined)
                if (name !== undefined) void store.rename(block.id, name)
              }}
              onRemove={() => void remove(block.id)}
            />
          ))}
        </ul>
      )}
    </section>
  )
}
