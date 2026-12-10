import { t } from '@biofigure-lab/i18n'
import { Trans, useTranslation } from '@biofigure-lab/i18n/react'
import { CollectionRow } from '@biofigure-lab/ui/components/collection-row/CollectionRow'
import { DropdownMenu } from '@biofigure-lab/ui/components/menu/Menu'
import { IconButton } from '@biofigure-lab/ui/components/icon-button/IconButton'
import { IconTile, type IconTileLook } from '@biofigure-lab/ui/components/icon-tile/IconTile'
import { cn } from '@biofigure-lab/ui/lib/cn'
import { SearchField } from '@biofigure-lab/ui/components/search-field/SearchField'
import { SegmentedToggle } from '@biofigure-lab/ui/components/segmented-toggle/SegmentedToggle'
import { Skeleton } from '@biofigure-lab/ui/components/skeleton/Skeleton'
import { Flag, LayoutGrid, List, MoreHorizontal } from 'lucide-react'
import { memo, useEffect, useMemo, useRef, useState } from 'react'

import { emitAppEvent } from '../app-events'
import { browseIcons, ICON_DRAG_TYPE, iconById, inStyle, isDarkLineArt, libraryIcons, needsLightBacking, orderByShownName, styleVersion, type IconStyle, type LibraryIcon } from '../editor/icon-library'
import { shownCategory, shownName } from '../editor/icon-texts'
import { PropertiesHeader } from './properties-pane'
import { useIconSvg } from './useIconSvg'
import { useIconTexts } from './useIconTexts'
import { useIconThumbnail } from './useIconThumbnail'

const viewOptions = () =>
  [
    { value: 'badge', icon: LayoutGrid, label: t('library.view.tiles') },
    { value: 'row', icon: List, label: t('library.view.list') },
  ] as const satisfies readonly { value: IconTileLook; icon: typeof List; label: string }[]

export const pictureUrl = (svg: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`

const styleOptions = (): readonly { value: IconStyle; label: string }[] => [
  { value: 'clean', label: t('library.style.clean') },
  { value: 'graphite', label: t('library.style.graphite') },
  { value: 'shaded', label: t('library.style.shaded') },
  { value: 'scribble', label: t('library.style.scribble') },
]
const STYLE_SAMPLE = 'cells/t-cell-simple-flat'

function StylePicture({ style }: { style: IconStyle }) {
  const svg = useIconSvg(styleVersion(STYLE_SAMPLE, style))
  return svg ? <img src={pictureUrl(svg)} alt="" draggable={false} /> : <Skeleton className="size-full" />
}

export function TilePicture({ icon }: { icon: LibraryIcon }) {
  const near = useRef<HTMLSpanElement>(null)
  const svg = useIconSvg(icon.id, near)
  const thumb = useIconThumbnail(icon.id, svg, near)
  const src = useMemo(() => (thumb === null && svg ? pictureUrl(svg) : thumb), [thumb, svg])
  if (!svg || !src) {
    return (
      <span ref={near} className="block">
        <Skeleton className="size-full" />
      </span>
    )
  }
  return (
    <img
      src={src}
      alt=""
      draggable={false}
      className={cn(
        'dark:brightness-(--page-dim)',
        needsLightBacking(icon) ? 'dark:rounded-sm dark:bg-white dark:p-[6%]' : isDarkLineArt(svg) && 'dark:invert dark:hue-rotate-180',
      )}
    />
  )
}

export const COLLECTION_COVERS: Record<string, string> = {
  animals: 'animals/mouse-side-black',
  cells: 'cells/t-cell-glyph-outlined',
  'lab equipment': 'equipment/erlenmeyer-flask',
  'small molecules': 'small-molecules/aspirin-filled-rings',
}

type TileProps = { icon: LibraryIcon; name: string; look: IconTileLook; onAdd: (icon: LibraryIcon) => void; onReport?: (icon: LibraryIcon) => void }

const LibraryTile = memo(function LibraryTile({ icon, name, look, onAdd, onReport }: TileProps) {
  const { t } = useTranslation()
  const [menu, setMenu] = useState<'none' | 'ready' | 'open'>('none')
  const ready = () => setMenu((now) => (now === 'none' ? 'ready' : now))
  const tile = (
    <IconTile
      look={look}
      name={name}
      picture={<TilePicture icon={icon} />}
      draggable
      onDragStart={(event) => {
        event.dataTransfer.setData(ICON_DRAG_TYPE, icon.id)
        event.dataTransfer.effectAllowed = 'copy'
      }}
      onClick={() => onAdd(icon)}
    />
  )
  if (!onReport) return tile
  const label = t('library.moreAbout', { name })
  return (
    <div className="group/tile relative min-w-0" onPointerEnter={ready} onFocus={ready}>
      {tile}
      <div className={cn('absolute opacity-0 transition-opacity duration-(--duration-instant) group-focus-within/tile:opacity-100 group-hover/tile:opacity-100 pointer-coarse:opacity-100', look === 'row' ? 'top-2 right-1' : 'top-1 right-1')}>
        {menu === 'none' ? (
          <IconButton icon={MoreHorizontal} label={label} size="sm" onClick={() => setMenu('open')} />
        ) : (
          <DropdownMenu
            align="end"
            defaultOpen={menu === 'open'}
            trigger={<IconButton icon={MoreHorizontal} label={label} size="sm" />}
            sections={[{ label: name, actions: [{ label: t('library.reportIssue'), icon: Flag, onClick: () => onReport(icon) }] }]}
          />
        )}
      </div>
    </div>
  )
})

export const LibraryPanel = memo(function LibraryPanel({ icons = libraryIcons, onAdd, onReport }: { icons?: readonly LibraryIcon[]; onAdd: (icon: LibraryIcon) => void; onReport?: (icon: LibraryIcon) => void }) {
  const { t } = useTranslation()
  const texts = useIconTexts()
  const [query, setQuery] = useState('')
  const [look, setLook] = useState<IconTileLook>('badge')
  const [style, setStyle] = useState<IconStyle>('clean')
  const [collection, setCollection] = useState<string | null>(null)
  const ordered = useMemo(() => orderByShownName(icons, texts), [icons, texts])
  const categories = useMemo(
    () =>
      browseIcons(collection ? ordered.filter((icon) => icon.category === collection) : ordered, query, texts).map(({ category, icons: found }) => ({
        category,
        icons: inStyle(found, style),
      })),
    [ordered, query, style, collection, texts],
  )
  const categoryName = (category: string) => shownCategory(category, texts)
  const searching = query.trim() !== ''
  const foundAnywhere = useMemo(
    () => (collection && searching ? browseIcons(ordered, query, texts).length > 0 : categories.length > 0),
    [collection, searching, ordered, query, texts, categories],
  )
  useEffect(() => emitAppEvent({ name: 'icon_search', value: query, found: foundAnywhere }), [query, foundAnywhere])
  const list = useRef<HTMLDivElement>(null)
  const scrolled = useRef(0)
  const rememberScroll = () => {
    if (list.current && list.current.clientHeight > 0) scrolled.current = list.current.scrollTop
  }
  useEffect(() => {
    const element = list.current
    if (!element || typeof ResizeObserver === 'undefined') return
    let hidden = element.clientHeight === 0
    const observer = new ResizeObserver(() => {
      const gone = element.clientHeight === 0
      if (hidden && !gone) element.scrollTop = scrolled.current
      hidden = gone
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [])
  const coverOf = (category: string, inCategory: LibraryIcon[]) => {
    const cover = iconById(COLLECTION_COVERS[category] ?? '')
    return (cover && inStyle([cover], style)[0]) ?? inCategory[0]
  }
  const closeCollection = () => {
    setCollection(null)
    setQuery('')
  }

  const switches = (
    <div className="flex items-center gap-1.5">
      <SegmentedToggle label={t('library.iconStyle')} options={styleOptions().map((option) => ({ ...option, picture: <StylePicture style={option.value} /> }))} value={style} onValueChange={setStyle} />
      <SegmentedToggle label={t('library.viewLabel')} options={viewOptions()} value={look} onValueChange={setLook} />
    </div>
  )
  const tiles = (shown: LibraryIcon[], first = false) => (
    <div className={look === 'row' ? 'flex flex-col' : 'grid grid-cols-3 gap-2'}>
      {shown.map((icon, i) => (
        <div key={icon.id} data-feature-tip-show={first && i === 0 ? 'icon-collections' : undefined} data-feature-tip-dot={first && i === 0 ? 'beside' : undefined} className={cn('-m-[3px] min-w-0 p-[3px] [content-visibility:auto]', look === 'row' ? '[contain-intrinsic-size:auto_40px]' : '[contain-intrinsic-size:auto_140px]')}>
          <LibraryTile icon={icon} name={shownName(icon, texts)} look={look} onAdd={onAdd} onReport={onReport} />
        </div>
      ))}
    </div>
  )

  return (
    <aside aria-label={t('library.label')} className="flex min-h-0 flex-1 flex-col overflow-hidden bg-panel">
      {collection ? (
        <PropertiesHeader backLabel={t('library.backToCollections')} name={categoryName(collection)} onBack={closeCollection} />
      ) : (
        <div className="flex h-12 shrink-0 items-center px-3 text-sm font-semibold">{t('library.heading')}</div>
      )}
      <div className="flex flex-col gap-2 p-3 pt-0 pb-2">
        <SearchField
          label={t('library.search')}
          placeholder={t('library.search')}
          value={query}
          onValueChange={setQuery}
        />
      </div>

      <div ref={list} onScroll={rememberScroll} className="flex-1 overflow-y-auto px-3 pb-3 [scrollbar-gutter:stable]">
        {icons.length === 0 ? (
          <div role="status" className="flex flex-col gap-1.5 pt-4 text-center text-xs text-muted-foreground">
            <p className="font-medium text-foreground">{t('library.notInstalledTitle')}</p>
            <p>
              <Trans i18nKey="library.notInstalledText" components={{ code: <code className="rounded-sm bg-muted px-1 py-0.5 font-mono" /> }} />
            </p>
          </div>
        ) : (
          categories.length === 0 && (
            <p className="pt-4 text-center text-xs text-muted-foreground">
              {query ? t('library.noMatch', { query }) : t('library.noIcons')}
            </p>
          )
        )}
        {!collection && !searching && categories.length > 0 && (
          <nav aria-label={t('library.collections')} className="flex flex-col gap-2 pt-2">
            {categories.map(({ category, icons: inCategory }) => {
              const cover = coverOf(category, inCategory)
              return <CollectionRow key={category} data-feature-tip="icon-collections" data-feature-tip-dot={category === 'animals' ? 'top-left' : undefined} name={categoryName(category)} selected={false} picture={cover && <TilePicture icon={cover} />} onClick={() => setCollection(category)} />
            })}
          </nav>
        )}
        {(collection || searching) &&
          categories.map(({ category, icons: inCategory }, index) => (
            <section key={category} aria-label={categoryName(category)} className="pt-2">
              <div className={cn('mb-2 flex h-7 items-center', collection ? 'justify-end' : 'justify-between')}>
                {!collection && <h3 className="section-label">{categoryName(category)}</h3>}
                {index === 0 && switches}
              </div>
              {tiles(inCategory, index === 0)}
            </section>
          ))}
      </div>
    </aside>
  )
})
