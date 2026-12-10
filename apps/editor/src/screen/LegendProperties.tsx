import { useTranslation } from '@biofigure-lab/i18n/react'
import { Button } from '@biofigure-lab/ui/components/button/Button'
import { ColorInput, ColorSwatches } from '@biofigure-lab/ui/components/color-input/ColorInput'
import { IconButton } from '@biofigure-lab/ui/components/icon-button/IconButton'
import { Popover } from '@biofigure-lab/ui/components/popover/Popover'
import { CollectionRow } from '@biofigure-lab/ui/components/collection-row/CollectionRow'
import { SearchField } from '@biofigure-lab/ui/components/search-field/SearchField'
import { SegmentedToggle } from '@biofigure-lab/ui/components/segmented-toggle/SegmentedToggle'
import { useToast } from '@biofigure-lab/ui/components/toast/Toast'
import { cn } from '@biofigure-lab/ui/lib/cn'
import { ChevronLeft, ListOrdered, Minus, Palette, Plus, Shapes, Unlink } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'

import { emitAppEvent } from '../app-events'
import type { FigureCanvas, SelectionInfo } from '../editor/FigureCanvas'
import { browseIcons, libraryIcons, loadIconSvg, orderByShownName, type LibraryIcon } from '../editor/icon-library'
import { shownCategory, shownName, type IconTexts } from '../editor/icon-texts'
import { LEGEND_LOOKS, isDefaultLabel, legendSvg, type LegendLayout, type LegendLook, type LegendRow, type LegendSettings } from '../editor/legend-block'
import { LiveScriptField } from './fields'
import { Tile } from './FrameProperties'
import { detachLegendWithUndo, removeLegendRowWithUndo } from './legend-actions'
import { COLLECTION_COVERS, TilePicture } from './LibraryPanel'
import { PropertiesHeader, PropRow, PropRows } from './properties-pane'
import { PRESET_GROUPS, ROW, swatchLook } from './SequenceProperties'
import { PresetPicker } from './ShapeProperties'
import { useIconSvg } from './useIconSvg'
import { useIconTexts } from './useIconTexts'

const MERGE_LEGEND_TITLE = 'legend-title'
const ID_DOWN = 'down'
const ID_ACROSS = 'across'

const svgUrl = (svg: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`

function LookPicture({ settings, look }: { settings: LegendSettings; look: LegendLook }) {
  const svg = useMemo(() => legendSvg({ ...settings, look, layout: 'down', rows: settings.rows.slice(0, 3) }, { bars: true }), [settings, look])
  return <span aria-hidden="true" className="block size-full [&>svg]:size-full" dangerouslySetInnerHTML={{ __html: svg }} />
}

function LayoutPicture({ layout }: { layout: LegendLayout }) {
  return (
    <svg viewBox="0 0 40 24" className="size-full" aria-hidden="true">
      {[0, 1, 2].map((i) =>
        layout === 'down' ? (
          <g key={i}>
            <rect x={9} y={3 + i * 7} width={5} height={5} rx={1} fill="currentColor" />
            <rect x={16.5} y={4.75 + i * 7} width={14} height={1.6} rx={0.8} fill="currentColor" opacity={0.55} />
          </g>
        ) : (
          <g key={i}>
            <rect x={2 + i * 12.5} y={9.5} width={5} height={5} rx={1} fill="currentColor" />
            <rect x={8.5 + i * 12.5} y={11.2} width={4.5} height={1.6} rx={0.8} fill="currentColor" opacity={0.55} />
          </g>
        ),
      )}
    </svg>
  )
}

function PickIcon({ icon, name, on, onPick }: { icon: LibraryIcon; name: string; on: boolean; onPick: () => void }) {
  return (
    <button
      type="button"
      title={name}
      aria-label={name}
      aria-pressed={on}
      onClick={onPick}
      className={cn('grid aspect-square place-items-center rounded-md border bg-muted p-1 transition-colors duration-(--duration-instant) focus-visible:outline-2 focus-visible:outline-ring [&>*]:size-full', on ? 'border-primary ring-1 ring-primary' : 'border-transparent hover:border-border-strong')}
    >
      <TilePicture icon={icon} />
    </button>
  )
}

function IconGrid({ icons, row, texts, onIcon }: { icons: readonly LibraryIcon[]; row: LegendRow; texts?: IconTexts; onIcon: (id: string, name: string) => void }) {
  return (
    <div className="grid grid-cols-6 gap-1">
      {icons.map((icon) => (
        <PickIcon key={icon.id} icon={icon} name={shownName(icon, texts)} on={row.kind === 'icon' && row.iconId === icon.id} onPick={() => onIcon(icon.id, icon.name)} />
      ))}
    </div>
  )
}

function IconChoices({ row, onIcon }: { row: LegendRow; onIcon: (id: string, name: string) => void }) {
  const { t } = useTranslation('properties')
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState<string>()
  const searching = query.trim() !== ''
  const texts = useIconTexts()
  const ordered = useMemo(() => orderByShownName(libraryIcons, texts), [texts])
  const found = useMemo(() => (searching ? browseIcons(ordered, query, texts) : []), [searching, query, ordered, texts])
  const categories = useMemo(() => browseIcons(ordered, ''), [ordered])
  const anyFound = found.length > 0
  useEffect(() => emitAppEvent({ name: 'icon_search', value: query, found: anyFound }), [query, anyFound])
  const categoryTitle = (category: string) => shownCategory(category, texts)
  const open = categories.find((each) => each.category === category)
  return (
    <div className="flex flex-col gap-2">
      <SearchField label={t('legend.searchIcons')} placeholder={t('legend.searchIcons')} value={query} onValueChange={setQuery} />
      <div className="flex max-h-72 flex-col gap-2 overflow-y-auto pr-1">
        {searching ? (
          found.length === 0 ? (
            <p className="px-1 py-3 text-xs text-muted-foreground">{t('legend.noIconsMatch', { query })}</p>
          ) : (
            found.map((group) => (
              <div key={group.category} role="group" aria-label={categoryTitle(group.category)} className="flex flex-col gap-1">
                <span className="text-xs text-muted-foreground">{categoryTitle(group.category)}</span>
                <IconGrid icons={group.icons} row={row} texts={texts} onIcon={onIcon} />
              </div>
            ))
          )
        ) : open ? (
          <>
            <Button variant="ghost" size="sm" className="-ml-1 gap-1 self-start" onClick={() => setCategory(undefined)}>
              <ChevronLeft aria-hidden="true" />
              {categoryTitle(open.category)}
            </Button>
            <IconGrid icons={open.icons} row={row} texts={texts} onIcon={onIcon} />
          </>
        ) : (
          categories.map(({ category: each, icons }) => {
            const cover = icons.find((icon) => icon.id === COLLECTION_COVERS[each]) ?? icons[0]
            return <CollectionRow key={each} name={categoryTitle(each)} selected={false} picture={cover && <TilePicture icon={cover} />} onClick={() => setCategory(each)} />
          })
        )}
      </div>
    </div>
  )
}

function MarkerChoices({ row, onIcon, onColor, used }: { row: LegendRow; onIcon: (id: string, name: string) => void; onColor: (color: string) => void; used: () => readonly string[] }) {
  const { t } = useTranslation('properties')
  const [tab, setTab] = useState<LegendRow['kind']>(row.kind)
  return (
    <div className="flex flex-col gap-3 p-3">
      <SegmentedToggle
        label={t('legend.showAs')}
        showLabels
        className="h-8 w-full"
        value={tab}
        onValueChange={setTab}
        options={[
          { value: 'swatch', label: t('legend.color'), icon: Palette },
          { value: 'icon', label: t('legend.icon'), icon: Shapes },
        ]}
      />
      {tab === 'icon' ? (
        <IconChoices row={row} onIcon={onIcon} />
      ) : (
        <ColorSwatches label={t('legend.colorOf', { name: row.label || t('legend.row') })} value={row.kind === 'swatch' ? row.color : undefined} onChange={(color) => color && onColor(color)} used={used} />
      )}
    </div>
  )
}

function IconMarker({ row }: { row: LegendRow }) {
  const loaded = useIconSvg(row.svg ? undefined : row.iconId)
  const svg = row.svg ?? loaded
  return svg ? <img src={svgUrl(svg)} alt="" className="size-6" /> : <span className="size-5 rounded-md bg-muted" />
}

type Props = {
  figure: FigureCanvas | null
  legend: SelectionInfo
  onBack: () => void
}

export function LegendProperties({ figure, legend, onBack }: Props) {
  const { t } = useTranslation('properties')
  const toasts = useToast()
  const settings = legend.legend
  if (!settings) return null
  const lone = settings.rows.length < 2
  const setIcon = (row: LegendRow, id: string, name: string) => {
    void loadIconSvg(id).then((svg) => {
      figure?.updateLegendRow(row.id, { kind: 'icon', iconId: id, svg, ...(isDefaultLabel(row, libraryIcons.find((icon) => icon.id === row.iconId)?.name) && { label: name }) })
    })
  }
  return (
    <>
      <PropertiesHeader backLabel={t('legend.backToBlocks')} picture={<ListOrdered />} name={t('legend.legend')} onBack={onBack} />
      <div className="px-3 pt-1 pb-3">
        <div className="flex flex-col gap-1 rounded-lg border border-border bg-muted/40 p-2">
          <div className="px-1 pb-0.5 text-xs text-muted-foreground">{t('legend.rows')}</div>
          {settings.rows.map((row) => (
            <div key={row.id} className="flex min-w-0 items-center gap-1.5">
              <Popover
                title={t('legend.iconOrColorFor', { name: row.label || t('legend.thisRow') })}
                className="w-80"
                trigger={
                  <button
                    type="button"
                    aria-label={t('legend.iconOrColorOf', { name: row.label || t('legend.row') })}
                    className="grid size-8 shrink-0 place-items-center overflow-hidden rounded-md border border-border-strong bg-white transition-colors duration-(--duration-instant) hover:border-foreground/30 focus-visible:outline-2 focus-visible:outline-ring"
                  >
                    {row.kind === 'icon' ? <IconMarker row={row} /> : <span className="size-full" style={{ background: row.color }} />}
                  </button>
                }
              >
                <MarkerChoices row={row} onIcon={(id, name) => setIcon(row, id, name)} onColor={(color) => figure?.updateLegendRow(row.id, { kind: 'swatch', color })} used={() => figure?.usedColors() ?? []} />
              </Popover>
              <LiveScriptField label={t('legend.labelOf', { name: row.label || t('legend.row') })} value={{ text: row.label, runs: row.labelStyles }} placeholder={t('legend.label')} onType={(next) => figure?.updateLegendRow(row.id, { label: next.text, labelStyles: next.runs }, `legend-label-${row.id}`)} className="min-w-0 flex-1" />
              <IconButton icon={Minus} label={lone ? t('legend.aLegendKeepsAt') : t('legend.remove', { name: row.label || t('legend.row') })} disabled={lone} onClick={() => removeLegendRowWithUndo(toasts, figure, row.id, row.label)} />
            </div>
          ))}
          <Button variant="secondary" size="sm" className="mt-1 gap-1.5 self-end" onClick={() => figure?.addLegendRow()}>
            <Plus aria-hidden="true" />
            {t('legend.row2')}
          </Button>
        </div>
      </div>
      <PropRows className="border-t border-border pt-3 [&>[data-wide-label]:not(:first-child)]:mt-3">
        <PropRow id="Layout" label={t('legend.layout')} wide>
          <div role="group" aria-label={t('legend.legendLayout')} className="grid w-full grid-cols-2 gap-1.5">
            {([ID_DOWN, ID_ACROSS] as const).map((layout) => (
              <Tile key={layout} name={layout === 'down' ? t('legend.down') : t('legend.across')} short={layout === 'down' ? t('legend.down') : t('legend.across')} on={settings.layout === layout} onClick={() => figure?.setLegend({ layout })}>
                <LayoutPicture layout={layout} />
              </Tile>
            ))}
          </div>
        </PropRow>
        <PropRow id="Style" label={t('legend.style')} wide>
          <div role="group" aria-label={t('legend.legendStyle')} className="grid w-full grid-cols-3 gap-1.5">
            {LEGEND_LOOKS.map((look) => (
              <Tile key={look.id} name={look.name} short={look.name} on={settings.look === look.id} onClick={() => figure?.setLegend({ look: look.id })}>
                <LookPicture settings={settings} look={look.id} />
              </Tile>
            ))}
          </div>
        </PropRow>
        {settings.look === 'boxed' && (
          <PropRow id="Header" label={t('legend.header')}>
            <LiveScriptField label={t('legend.header')} value={{ text: settings.title, runs: settings.titleStyles }} placeholder={t('legend.noHeaderText')} onType={(next) => figure?.setLegend({ title: next.text, titleStyles: next.runs }, MERGE_LEGEND_TITLE)} className="min-w-0 flex-1" />
          </PropRow>
        )}
        {settings.look !== 'plain' && (
          <PropRow id="Preset" label={t('legend.preset')} wide>
            <PresetPicker
              groups={PRESET_GROUPS}
              row={ROW}
              look={swatchLook}
              isOn={(preset) => preset.color === settings.color.toLowerCase()}
              onPick={(preset) => figure?.setLegend({ color: preset.color })}
              columns={6}
              customLabel={t('legend.customColor')}
              custom={<ColorInput label={t('legend.legendColor')} value={settings.color} onChange={(next) => next && figure?.setLegend({ color: next })} used={() => figure?.usedColors() ?? []} className="min-w-0 flex-1" />}
            />
          </PropRow>
        )}
      </PropRows>
      <div className="border-t border-border p-3">
        <Button variant="secondary" size="sm" className="w-full gap-1.5" onClick={() => void detachLegendWithUndo(toasts, figure)}>
          <Unlink aria-hidden="true" />
          {t('legend.detachLegend')}
        </Button>
      </div>
    </>
  )
}
