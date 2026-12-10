import type { ExportFormat } from '@biofigure-lab/export/export-figure'
import { currentLocale, formatDate, formatNumber, t } from '@biofigure-lab/i18n'
import { useTranslation } from '@biofigure-lab/i18n/react'
import { Button } from '@biofigure-lab/ui/components/button/Button'
import { Dialog, DialogClose } from '@biofigure-lab/ui/components/dialog/Dialog'
import { iconButtonVariants, IconButton } from '@biofigure-lab/ui/components/icon-button/IconButton'
import { ContextMenu, DropdownMenu, type MenuSection } from '@biofigure-lab/ui/components/menu/Menu'
import { Skeleton } from '@biofigure-lab/ui/components/skeleton/Skeleton'
import { useToast } from '@biofigure-lab/ui/components/toast/Toast'
import { AppMenuButton, AppMenuDrawer } from '@biofigure-lab/ui/components/app-sidebar/AppMenuDrawer'
import { AppSidebar, type AppSidebarProps, sidebarRowClass } from '@biofigure-lab/ui/components/app-sidebar/AppSidebar'
import { KEEP_DAYS } from '@biofigure-lab/figures'
import { usePhoneLayout } from '@biofigure-lab/ui/lib/use-media-query'
import { cn } from '@biofigure-lab/ui/lib/cn'
import { Copy, Download, Eye, LayoutGrid, ListX, MessageSquare, MoreHorizontal, Moon, Pencil, Plus, Sun, Swords, Trash2, UserPlus } from 'lucide-react'
import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react'

import { emitAppEvent } from '../app-events'
import { EXAMPLE_ID } from '../editor/example-seed'
import { keepBrowserDataOnce } from '../editor/keep-data'
import { sizeLabel, type PageMm } from '../editor/page-size'
import type { Figure, FigureStore } from '../editor/storage'
import { NewFigureDialog } from './NewFigureDialog'
import { RecentlyDeleted } from './RecentlyDeleted'
import { site } from '../site/site'
import type { FigureFilter } from '../site/types'
import { TEMPLATES, type Template } from '../templates/templates'
import { useFigureDownload } from './useFigureDownload'
import { useTheme } from './useTheme'
import { EditorTips, type TipId } from './EditorTips'

type StartScreenProps = {
  store: FigureStore
  ready: Promise<unknown>
  signedIn?: boolean
  onOpen: (id: string) => void
  page?: HomePage
  onPage?: (page: HomePage) => void
}

export type HomePage = 'figures' | 'arena' | 'deleted'

const START_TIPS: TipId[] = ['new-figure', 'new-figure-dialog']

export function StartScreen({ store, ready, signedIn = false, onOpen, page = 'figures', onPage }: StartScreenProps) {
  const { t } = useTranslation()
  const [figures, setFigures] = useState<Figure[]>()
  const [deleted, setDeleted] = useState<Figure[]>()
  const [failed, setFailed] = useState(false)
  const [theme, toggleTheme] = useTheme()
  const toasts = useToast()
  const [filter, setFilter] = useState<FigureFilter>(readFilter)
  const pickFilter = (next: FigureFilter) => {
    setFilter(next)
    writeFilter(next)
  }
  const feedback = site.useFeedback()
  const [sharing, setSharing] = useState<Figure>()
  const [shareOpen, setShareOpen] = useState(false)
  const [leaving, setLeaving] = useState<string[]>([])
  const [deleting, setDeleting] = useState<Figure>()
  const [deleteOpen, setDeleteOpen] = useState(false)
  const deleteToasts = useRef(new Set<string>())
  const download = useFigureDownload()

  const reload = useCallback(
    () =>
      ready
        .then(() => Promise.all([store.list(), store.listDeleted()]))
        .then(
          ([list, gone]) => {
            setFigures(list)
            setDeleted(gone)
          },
          () => {
            setFigures([])
            setDeleted([])
            setFailed(true)
          },
        ),
    [ready, store],
  )
  useEffect(() => void ready.then(() => store.purgeExpired()).then(reload, reload), [ready, store, reload])
  useEffect(() => store.subscribe(() => void reload()), [store, reload])

  const create = (page: PageMm) => {
    void store.create(page).then(
      (figure) => {
        void keepBrowserDataOnce()
        emitAppEvent({ name: 'figure_created', value: 'blank' })
        onOpen(figure.id)
      },
      () => setFailed(true),
    )
  }

  const createFromTemplate = (template: Template) => {
    void template
      .load()
      .then((file) => store.createFrom({ ...file, name: template.name }))
      .then(
        (figure) => {
          void keepBrowserDataOnce()
          emitAppEvent({ name: 'figure_created', value: 'template' })
          emitAppEvent({ name: 'template_used', value: template.id })
          onOpen(figure.id)
        },
        () => setFailed(true),
      )
  }

  const askDelete = (figure: Figure) => {
    setDeleting(figure)
    setDeleteOpen(true)
  }

  const remove = (figure: Figure) => {
    setFigures((list) => list?.filter((item) => item.id !== figure.id))
    void store.remove(figure.id).then(() => {
      const id: string = toasts.add({
        title: t('start.toast.deleted'),
        description: figure.name,
        onClose: () => void deleteToasts.current.delete(id),
        actionProps: {
          children: t('start.toast.undo'),
          onClick: () => {
            toasts.close(id)
            void store.restore(figure.id).then(reload)
          },
        },
        data: {
          secondAction: {
            label: t('start.toast.view'),
            onClick: () => {
              toasts.close(id)
              onPage?.('deleted')
            },
          },
        },
      })
      deleteToasts.current.add(id)
    }, reload)
  }

  const { close: closeToast } = toasts
  useEffect(() => {
    if (page !== 'deleted') return
    deleteToasts.current.forEach((id) => closeToast(id))
    deleteToasts.current.clear()
  }, [page, closeToast])

  const restore = (figure: Figure) => {
    setDeleted((list) => list?.filter((item) => item.id !== figure.id))
    void store.restore(figure.id).then(
      () => {
        void reload()
        const id = toasts.add({
          title: t('start.toast.restored'),
          description: figure.name,
          actionProps: {
            children: t('start.toast.open'),
            onClick: () => {
              toasts.close(id)
              onOpen(figure.id)
            },
          },
        })
      },
      reload,
    )
  }

  const rename = (figure: Figure, name: string) => {
    setFigures((list) => list?.map((item) => (item.id === figure.id ? { ...item, name } : item)))
    void store.save(figure.id, { name }).then(reload, reload)
  }

  const copy = (figure: Figure, title: string) => {
    void store.createFrom({ name: t('defaults.copyOf', { name: figure.name }), page: figure.page, slides: figure.slides, thumbnail: figure.thumbnail }).then(
      (made) => {
        void reload()
        const id = toasts.add({
          title,
          description: made.name,
          actionProps: {
            children: t('start.toast.undo'),
            onClick: () => {
              toasts.close(id)
              void store.discard(made.id).then(reload)
            },
          },
        })
      },
      () => toasts.add({ title: t('start.toast.copyFailedTitle'), description: t('start.toast.copyFailedText') }),
    )
  }

  const share = (figure: Figure) => {
    setSharing(figure)
    setShareOpen(true)
  }

  const leave = (figure: Figure) => {
    const slot = site.SharedFigures
    if (!slot) return
    setLeaving((ids) => [...ids, figure.id])
    const putBack = () => setLeaving((ids) => ids.filter((id) => id !== figure.id))
    let undone = false
    let sent = false
    const send = () => {
      if (undone || sent) return
      sent = true
      slot.leave(figure, store).then(
        () => {
          putBack()
          void reload()
        },
        () => {
          putBack()
          toasts.add({ title: t('start.toast.removeFailedTitle'), description: t('start.toast.removeFailedText') })
        },
      )
    }
    const id = toasts.add({
      title: t('start.toast.removedFromList'),
      description: figure.name,
      onClose: send,
      actionProps: {
        children: t('start.toast.undo'),
        onClick: () => {
          undone = true
          putBack()
          toasts.close(id)
        },
      },
    })
  }

  const newFigureButton = (
    <Button variant="primary" className="tap-area">
      <Plus className="size-4" strokeWidth={2} aria-hidden="true" />
      {t('start.newFigure')}
    </Button>
  )

  const themeButton = <IconButton icon={theme === 'dark' ? Sun : Moon} label={theme === 'dark' ? t('start.theme.toLight') : t('start.theme.toDark')} onClick={toggleTheme} />
  const account = site.AccountControl && (
    <>
      <div className="mx-1 h-5 w-px bg-border" />
      <site.AccountControl />
    </>
  )
  const logo = (
    <div className="flex items-center gap-2">
      <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" className="size-6" />
      <span className="font-semibold">{t('app.name')}</span>
    </div>
  )

  const hasChips = Boolean(site.SharedFigures && signedIn)
  const activeFilter = hasChips ? filter : 'all'
  const visible = figures?.filter((figure) => !leaving.includes(figure.id) && (activeFilter === 'all' || (activeFilter === 'mine') === isMine(figure)))

  const showTile = !failed && activeFilter !== 'shared' && figures !== undefined

  const figuresPage = page === 'deleted' ? (
    <RecentlyDeleted figures={deleted} onRestore={restore} onBack={() => onPage?.('figures')} />
  ) : (
    <div className="mx-auto flex max-w-6xl flex-col gap-6 px-8 pt-8 pb-24 max-md:px-4">
      <EditorTips ids={START_TIPS} />
      <div className="flex flex-col gap-3">
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <h1 className="text-lg font-semibold">{signedIn ? t('start.headingSignedIn') : t('start.heading')}</h1>
            <p className="text-muted-foreground">{signedIn ? t('start.savedAccount') : t('start.savedBrowser')}</p>
          </div>
          <NewFigureDialog trigger={newFigureButton} onCreate={create} templates={TEMPLATES} onCreateTemplate={createFromTemplate} />
          <DropdownMenu
            align="end"
            sections={[{ label: t('start.pageMenu'), actions: [{ label: t('start.deleted.open'), icon: Trash2, onClick: () => onPage?.('deleted') }] }]}
            trigger={
              <button type="button" aria-label={t('start.pageMenu')} className={cn(iconButtonVariants({ size: 'sm' }), 'tap-area shrink-0 data-popup-open:bg-muted focus-visible:ring-3 focus-visible:ring-ring/40 focus-visible:outline-none')}>
                <MoreHorizontal strokeWidth={1.75} aria-hidden="true" />
              </button>
            }
          />
        </div>
        {hasChips && site.SharedFigures && (!figures || figures.length > 0) && <div className="h-7 min-w-0">{figures && <site.SharedFigures.Filter figures={figures} value={filter} onValueChange={pickFilter} />}</div>}
      </div>

      {failed && (
        <p role="alert" className="rounded-md border border-destructive px-3 py-2 text-destructive">
          {t('start.savingBlocked')}
        </p>
      )}

      {figures === undefined ? (
        <ul aria-busy="true" aria-label={t('start.loading')} className={gridClass}>
          {[0, 1, 2, 3].map((key) => (
            <li key={key} className="flex flex-col gap-2">
              <Skeleton className="aspect-[4/3] w-full" />
              <Skeleton shape="text" className="w-2/3" />
              <Skeleton shape="text" className="w-1/3" />
            </li>
          ))}
        </ul>
      ) : figures.length > 0 && activeFilter === 'shared' && visible?.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed px-6 py-16 text-center">
          <p className="text-muted-foreground">{t('start.emptyChip.shared')}</p>
          <button type="button" onClick={() => pickFilter('all')} className="rounded-sm text-primary underline underline-offset-2 outline-none focus-visible:ring-3 focus-visible:ring-ring/40">
            {t('start.emptyChip.showAll')}
          </button>
        </div>
      ) : visible?.length === 0 && !showTile ? null : (
        <ul aria-label={t('start.list')} className={gridClass}>
          {showTile && <NewFigureTile onCreate={create} onCreateTemplate={createFromTemplate} />}
          {visible?.map((figure) => {
            const mine = isMine(figure)
            return (
              <FigureCard
                key={figure.id}
                figure={figure}
                onOpen={() => {
                  void keepBrowserDataOnce()
                  onOpen(figure.id)
                }}
                onRename={mine ? (name) => rename(figure, name) : undefined}
                onCopy={() => copy(figure, mine ? t('start.toast.duplicated') : t('start.toast.copied'))}
                onShare={mine && site.SharedFigures && signedIn ? () => share(figure) : undefined}
                onDownload={(format) => download(figure, format)}
                onDelete={mine ? () => askDelete(figure) : undefined}
                onLeave={!mine && site.SharedFigures ? () => leave(figure) : undefined}
              />
            )
          })}
        </ul>
      )}
      {site.SharedFigures && sharing && <site.SharedFigures.ShareDialog figure={sharing} store={store} open={shareOpen} onOpenChange={setShareOpen} />}
      <Dialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        size="narrow"
        title={t('start.confirmDelete.title')}
        description={deleting && t('start.confirmDelete.description', { name: deleting.name, days: KEEP_DAYS })}
        actions={
          <>
            <DialogClose render={<Button className="tap-area">{t('start.confirmDelete.cancel')}</Button>} />
            <DialogClose
              render={
                <Button
                  variant="danger"
                  className="tap-area"
                  onClick={() => {
                    if (deleting) remove(deleting)
                  }}
                >
                  {t('start.confirmDelete.confirm')}
                </Button>
              }
            />
          </>
        }
      />
    </div>
  )

  if (site.arena) return <Home page={page} onPage={onPage} logo={logo} themeButton={themeButton} account={account} figuresPage={figuresPage} feedback={feedback} arena={site.arena} />

  return (
    <div className="flex h-dvh flex-col bg-background text-sm text-foreground">
      <header className="flex h-(--topbar-height) shrink-0 items-center gap-1 border-b bg-panel px-4">
        {logo}
        <div className="ml-auto flex items-center gap-1">
          {themeButton}
          {account}
        </div>
      </header>
      {site.StartBanner && <site.StartBanner />}

      <main className="flex-1 overflow-y-auto [scrollbar-gutter:stable]">{figuresPage}</main>

      {feedback.open && (
        <Button variant="secondary" onClick={() => feedback.open?.()} className="fixed right-4 bottom-4 h-9 rounded-full bg-panel px-4 shadow-lg">
          <MessageSquare className="size-4 text-primary" strokeWidth={2} aria-hidden="true" />
          {t('start.feedback')}
        </Button>
      )}
      {feedback.dialog}
    </div>
  )
}

type HomeProps = {
  page: HomePage
  onPage?: (page: HomePage) => void
  logo: ReactNode
  themeButton: ReactNode
  account: ReactNode
  figuresPage: ReactNode
  feedback: ReturnType<typeof site.useFeedback>
  arena: NonNullable<typeof site.arena>
}

function Home({ page, onPage, logo, themeButton, account, figuresPage, feedback, arena }: HomeProps) {
  const { t } = useTranslation()
  const phone = usePhoneLayout()
  const [menuOpen, setMenuOpen] = useState(false)
  const [arenaRun, setArenaRun] = useState(false)
  const summary = arena.useSummary(page)
  const left = summary ? summary.total - summary.checked : undefined
  const pages = [
    { id: 'figures', label: t('start.pages.figures'), short: t('start.pages.figuresShort'), icon: LayoutGrid, href: import.meta.env.BASE_URL },
    { id: 'arena', label: t('start.pages.arena'), short: t('start.pages.arenaShort'), icon: Swords, href: '#/arena', badge: left ? formatNumber(left) : undefined },
  ]
  const select = (id: string) => onPage?.(id === 'arena' ? 'arena' : 'figures')
  const title = page === 'deleted' ? t('start.deleted.title') : pages.find((p) => p.id === page)?.label
  const inRun = phone && page === 'arena' && arenaRun
  const sidebar: AppSidebarProps = {
    brand: logo,
    pages,
    value: page === 'deleted' ? 'figures' : page,
    onSelect: select,
    footer: feedback.open && {
      heading: t('start.help'),
      items: (
        <button
          type="button"
          className={`${sidebarRowClass} text-muted-foreground hover:bg-accent hover:text-foreground`}
          onClick={() => {
            setMenuOpen(false)
            feedback.open?.()
          }}
        >
          <MessageSquare aria-hidden="true" /> {t('start.feedback')}
        </button>
      ),
    },
    children: summary && summary.total > 0 && (
      <div className="rounded-lg border p-3">
        <p className="text-xs font-semibold">{t('start.arenaProgress.title')}</p>
        <p className="mt-0.5 text-xs text-muted-foreground">
          {t('start.arenaProgress.checked', { checked: formatNumber(summary.checked), total: formatNumber(summary.total) })}
        </p>
        <span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-muted">
          <span className="block h-full rounded-full bg-primary" style={{ width: `${(summary.checked / summary.total) * 100}%` }} />
        </span>
      </div>
    ),
  }
  return (
    <div className="flex h-dvh flex-col bg-background text-sm text-foreground">
      <div className="flex min-h-0 flex-1">
        {!phone && <AppSidebar {...sidebar} />}
        <div className="flex min-w-0 flex-1 flex-col">
          {!inRun && (
            <header className="flex h-(--topbar-height) shrink-0 items-center gap-2 border-b bg-panel px-4 max-md:pl-1">
              {phone && <AppMenuButton onClick={() => setMenuOpen(true)} />}
              <span className="font-semibold">{title}</span>
              <div className="ml-auto flex items-center gap-1">
                {themeButton}
                {account}
              </div>
            </header>
          )}
          {site.StartBanner && !inRun && <site.StartBanner />}
          <main className={inRun ? 'min-h-0 flex-1 overflow-hidden' : 'min-h-0 flex-1 overflow-y-auto [scrollbar-gutter:stable]'}>{page === 'arena' ? <arena.Page onRunChange={setArenaRun} /> : figuresPage}</main>
        </div>
      </div>
      {phone && <AppMenuDrawer {...sidebar} open={menuOpen} onOpenChange={setMenuOpen} />}
      {feedback.dialog}
    </div>
  )
}

const gridClass = 'grid grid-cols-[repeat(auto-fill,minmax(13rem,1fr))] gap-x-4 gap-y-6'

const FILTER_KEY = 'biofigure-lab:figure-filter'
function readFilter(): FigureFilter {
  try {
    const saved = localStorage.getItem(FILTER_KEY)
    return saved === 'mine' || saved === 'shared' ? saved : 'all'
  } catch {
    return 'all'
  }
}
function writeFilter(filter: FigureFilter) {
  try {
    localStorage.setItem(FILTER_KEY, filter)
  } catch {
    // Blocked storage: the filter just isn't remembered.
  }
}

const isMine = (figure: Figure) => (figure.access?.role ?? 'owner') === 'owner'

function NewFigureTile({ onCreate, onCreateTemplate }: { onCreate: (page: PageMm) => void; onCreateTemplate: (template: Template) => void }) {
  const { t } = useTranslation()
  const tile = (
    <button type="button" data-feature-tip="new-figure" className="group flex w-full flex-col gap-2 rounded-md text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/40">
      <span className="relative grid aspect-[4/3] w-full place-items-center rounded-md border bg-muted p-4 transition-colors duration-(--duration-instant) group-hover:border-border-strong">
        <span data-feature-tip-dot="bottom-left" className="grid w-full place-items-center bg-white shadow-sm" style={{ aspectRatio: '174 / 120' }}>
          <Plus className="size-10 text-neutral-500 transition-colors duration-(--duration-instant) group-hover:text-neutral-800" strokeWidth={1.75} aria-hidden="true" />
        </span>
      </span>
      <span className="flex min-w-0 flex-col">
        <span className="truncate font-medium">{t('start.newFigure')}</span>
        <span className="truncate text-xs text-muted-foreground">{t('start.newFigureHint')}</span>
        <span className="text-xs" aria-hidden="true">
          {' '}
        </span>
      </span>
    </button>
  )
  return (
    <li>
      <NewFigureDialog trigger={tile} onCreate={onCreate} templates={TEMPLATES} onCreateTemplate={onCreateTemplate} />
    </li>
  )
}

type FigureCardProps = {
  figure: Figure
  onOpen: () => void
  onRename?: (name: string) => void
  onCopy: () => void
  onShare?: () => void
  onDownload: (format: ExportFormat) => void
  onDelete?: () => void
  onLeave?: () => void
}

function FigureCard({ figure, onOpen, onRename, onCopy, onShare, onDownload, onDelete, onLeave }: FigureCardProps) {
  const { t } = useTranslation()
  const { width, height } = figure.page
  const owner = figure.access && !isMine(figure) ? figure.access.owner : undefined
  const [renaming, setRenaming] = useState(false)
  const renamingRef = useRef(false)
  const nameButton = useRef<HTMLButtonElement>(null)
  const startRename = () => {
    renamingRef.current = true
    setRenaming(true)
  }
  const endRename = (name: string | undefined, refocus: boolean) => {
    renamingRef.current = false
    setRenaming(false)
    const next = name?.trim()
    if (next && next !== figure.name) onRename?.(next)
    if (refocus) requestAnimationFrame(() => nameButton.current?.focus())
  }

  const download = { label: t('start.menu.download'), icon: Download, submenu: (['png', 'svg', 'pdf'] as const).map((format) => ({ label: format.toUpperCase(), onClick: () => onDownload(format) })) }
  const sections: MenuSection[] = onRename
    ? [
        {
          label: t('start.menu.edit'),
          actions: [{ label: t('start.menu.rename'), icon: Pencil, onClick: startRename }, { label: t('start.menu.duplicate'), icon: Copy, onClick: onCopy }, ...(onShare ? [{ label: t('start.menu.share'), icon: UserPlus, onClick: onShare }] : [])],
        },
        { label: t('start.menu.export'), actions: [download] },
        ...(onDelete ? [{ label: t('start.menu.remove'), actions: [{ label: t('start.menu.delete'), icon: Trash2, danger: true, onClick: onDelete }] }] : []),
      ]
    : [
        { label: t('start.menu.figure'), actions: [{ label: t('start.menu.makeCopy'), icon: Copy, onClick: onCopy }, download] },
        ...(onLeave ? [{ label: t('start.menu.list'), actions: [{ label: t('start.menu.removeFromList'), icon: ListX, danger: true, onClick: onLeave }] }] : []),
      ]

  return (
    <li className="group relative">
      <ContextMenu sections={sections} finalFocus={() => !renamingRef.current}>
        <div className="flex flex-col gap-2">
          <div className="relative">
            <button type="button" tabIndex={-1} aria-hidden="true" onClick={onOpen} className="block w-full rounded-md text-left outline-none">
              <span className="relative grid aspect-[4/3] w-full place-items-center rounded-md border bg-muted p-4 transition-colors duration-(--duration-instant) group-hover:border-border-strong">
                <span className="relative max-h-full max-w-full bg-white shadow-sm" style={{ aspectRatio: `${width} / ${height}`, width: width >= height ? '100%' : 'auto', height: width >= height ? 'auto' : '100%' }}>
                  {figure.thumbnail && <img src={figure.thumbnail} alt="" className="absolute inset-0 size-full" />}
                </span>
                {figure.access?.role === 'view' && (
                  <span className="absolute top-2 left-2 flex items-center gap-1 rounded bg-black/65 px-1.5 py-0.5 text-[10px] text-white">
                    <Eye className="size-3" aria-hidden="true" /> {t('start.card.viewOnly')}
                  </span>
                )}
                {site.SharedFigures && <site.SharedFigures.Faces figure={figure} />}
              </span>
            </button>
            {!renaming && (
              <DropdownMenu
                sections={sections}
                align="end"
                finalFocus={() => !renamingRef.current}
                trigger={
                  <button
                    type="button"
                    aria-label={t('start.card.moreOptions', { name: figure.name })}
                    className={cn(
                      iconButtonVariants({ size: 'sm' }),
                      'absolute top-2 right-2 bg-panel opacity-0 group-focus-within:opacity-100 group-hover:opacity-100 data-popup-open:bg-muted data-popup-open:opacity-100 focus-visible:ring-3 focus-visible:ring-ring/40 focus-visible:outline-none [@media(hover:none)]:opacity-100',
                    )}
                  >
                    <MoreHorizontal strokeWidth={1.75} aria-hidden="true" />
                  </button>
                }
              />
            )}
          </div>
          {renaming ? (
            <span className="flex min-w-0 flex-col">
              <RenameField name={figure.name} onDone={endRename} />
              <FigureDetails figure={figure} owner={owner} />
            </span>
          ) : (
            <button ref={nameButton} type="button" onClick={onOpen} className="flex min-w-0 flex-col rounded-md text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/40">
              <span className="truncate font-medium">{figure.name}</span>
              <FigureDetails figure={figure} owner={owner} />
            </button>
          )}
        </div>
      </ContextMenu>
    </li>
  )
}

function FigureDetails({ figure, owner }: { figure: Figure; owner?: { name: string; email: string } }) {
  const { t } = useTranslation()
  const edited = figure.id === EXAMPLE_ID && figure.updatedAt === figure.createdAt ? '\u00a0' : editedAgo(figure.updatedAt)
  return (
    <>
      <span className="truncate text-xs text-muted-foreground tabular-nums">{sizeLabel(figure.page)}</span>
      <span className="truncate text-xs text-muted-foreground">{owner ? t('start.card.ownerEdited', { name: firstName(owner), edited }) : edited}</span>
    </>
  )
}

function RenameField({ name, onDone }: { name: string; onDone: (name: string | undefined, refocus: boolean) => void }) {
  const { t } = useTranslation()
  const input = useRef<HTMLInputElement>(null)
  const finished = useRef(false)
  useEffect(() => {
    input.current?.focus()
    input.current?.select()
  }, [])
  const finish = (value: string | undefined, refocus: boolean) => {
    if (finished.current) return
    finished.current = true
    onDone(value, refocus)
  }
  return (
    <input
      ref={input}
      defaultValue={name}
      aria-label={t('start.card.name')}
      onKeyDown={(event) => {
        if (event.key === 'Enter') finish(event.currentTarget.value, true)
        else if (event.key === 'Escape') {
          event.stopPropagation()
          finish(undefined, true)
        }
      }}
      onBlur={(event) => finish(event.currentTarget.value, false)}
      className="h-6 w-full min-w-0 rounded-sm border border-ring bg-input px-1 text-sm font-medium ring-3 ring-ring/20 outline-none"
    />
  )
}

const firstName = (person: { name: string; email: string }) => person.name.trim().split(' ')[0] || person.email

function editedAgo(time: number): string {
  const seconds = (Date.now() - time) / 1000
  if (seconds < 60) return t('start.edited.justNow')
  const relative = new Intl.RelativeTimeFormat(currentLocale(), { numeric: 'auto' })
  if (seconds < 3600) return t('start.edited.ago', { when: relative.format(-Math.round(seconds / 60), 'minute') })
  if (seconds < 86400) return t('start.edited.ago', { when: relative.format(-Math.round(seconds / 3600), 'hour') })
  if (seconds < 30 * 86400) return t('start.edited.ago', { when: relative.format(-Math.round(seconds / 86400), 'day') })
  return t('start.edited.on', { date: formatDate(time, { day: 'numeric', month: 'short', year: 'numeric' }) })
}
