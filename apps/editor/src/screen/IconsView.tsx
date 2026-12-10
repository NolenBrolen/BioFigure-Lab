import { useTranslation } from '@biofigure-lab/i18n/react'
import { Button } from '@biofigure-lab/ui/components/button/Button'
import { ColorInput } from '@biofigure-lab/ui/components/color-input/ColorInput'
import { IconButton } from '@biofigure-lab/ui/components/icon-button/IconButton'
import { OptionCards } from '@biofigure-lab/ui/components/option-cards/OptionCards'
import { SegmentedToggle } from '@biofigure-lab/ui/components/segmented-toggle/SegmentedToggle'
import { Skeleton } from '@biofigure-lab/ui/components/skeleton/Skeleton'
import { Tabs, TabsPanel } from '@biofigure-lab/ui/components/tabs/Tabs'
import { Toggle } from '@biofigure-lab/ui/components/toggle/Toggle'
import { cn } from '@biofigure-lab/ui/lib/cn'
import { Replace, RotateCcw, Shell, SquarePlus, Type } from 'lucide-react'
import { createContext, use, useRef, useState, type ReactNode } from 'react'

import { toHex } from '../editor/color'
import { MAX_LABEL_LINES, changeLineCount, lineCount, newLineMemory } from '../editor/label-lines'
import type { FigureCanvas, SelectionInfo } from '../editor/FigureCanvas'
import { coatLabel, coatVersions } from '../editor/animal-order'
import { ICON_STYLES, allLibraryIcons, iconById, letterVersions, modeColor, needsLightBacking, signVersions, styleOf, styleVersion, type ColorMode, type LibraryIcon } from '../editor/icon-library'
import { shownName } from '../editor/icon-texts'
import { LiveTextArea } from './fields'
import { CaptionTextRows, FrameRows } from './FrameProperties'
import { LibraryPanel } from './LibraryPanel'
import { usePanelTab } from './panel-tab'
import { useStableCallback } from './use-stable-callback'
import { ReportIconButton } from './ReportIconButton'
import { useIconSvg } from './useIconSvg'
import { useIconTexts } from './useIconTexts'
import { OpacityRow, PropRow, PropRows, PropertiesHeader, SizeRow } from './properties-pane'

type Props = {
  figure: FigureCanvas | null
  icon?: SelectionInfo
  open: boolean
  onBack: () => void
  onAdd: (icon: LibraryIcon) => void
  onReport?: (icon: LibraryIcon) => void
  waiting?: { onCancel: () => void }
  replace?: { replacing: boolean; onStart: () => void; onCancel: () => void }
}

export function IconsView({ figure, icon, open, onBack, onAdd, onReport, waiting, replace }: Props) {
  const { t } = useTranslation('canvas')
  const library = icon?.iconId ? iconById(icon.iconId) : undefined
  const texts = useIconTexts()
  const showProps = open && icon !== undefined && !replace?.replacing
  const add = useStableCallback(onAdd)
  const report = useStableCallback((picked: LibraryIcon) => onReport?.(picked))
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className={cn('flex min-h-0 flex-1 flex-col', showProps && 'hidden')}>
        {replace?.replacing && (
          <div role="status" className="mx-3 mt-3 flex items-center gap-2 rounded-md border border-primary/25 bg-primary-subtle px-2.5 py-2 text-xs text-primary-subtle-foreground">
            <span className="min-w-0 flex-1">{t('icons.replacePrompt')}</span>
            <Button size="sm" variant="ghost" onClick={replace.onCancel}>
              {t('icons.cancel')}
            </Button>
          </div>
        )}
        {waiting && (
          <div role="status" className="mx-3 mt-3 flex items-center gap-2 rounded-md border border-primary/25 bg-primary-subtle px-2.5 py-2 text-xs text-primary-subtle-foreground">
            <span className="min-w-0 flex-1">{t('icons.spacePrompt')}</span>
            <Button size="sm" variant="ghost" onClick={waiting.onCancel}>
              {t('icons.cancel')}
            </Button>
          </div>
        )}
        <LibraryPanel onAdd={add} onReport={onReport ? report : undefined} />
      </div>
      {showProps && (
        <aside aria-label={t('icons.panel')} className="flex min-h-0 flex-1 flex-col overflow-y-auto bg-panel [scrollbar-gutter:stable]">
          <PropertiesHeader backLabel={t('icons.backToIcons')} picture={<Shell className="size-5" />} name={library && icon.name === library.name ? shownName(library, texts) : icon.name} onBack={onBack} />
          {replace && (icon.heldIcon || icon.iconPicked) && (
            <div className="px-3 pb-2">
              <Button variant="secondary" size="sm" className="w-full gap-1.5" onClick={replace.onStart}>
                <Replace aria-hidden="true" />
                {t('icons.replaceIcon')}
              </Button>
            </div>
          )}
          <IconTabs figure={figure} icon={icon}>
            <PropRows>
              <CoatRow figure={figure} icon={icon} />
              <StyleRow figure={figure} icon={icon} />
              <LettersRow figure={figure} icon={icon} />
              <SignsRow figure={figure} icon={icon} />
              <ColorModeRow figure={figure} icon={icon} />
              <PropRow id="Color" label={t('icons.color')} off={icon.colorMode === 'gray'}>
                <ColorInput
                  label={t('icons.iconColor')}
                  value={toHex(icon.fill)}
                  onChange={(fill) => fill && figure?.change({ fill })}
                  used={() => figure?.usedColors() ?? []}
                  className="min-w-0 flex-1"
                  end={<IconButton icon={RotateCcw} label={t('icons.originalColors')} onClick={() => void figure?.resetIconColors()} />}
                />
              </PropRow>
              <SizeRow width={icon.width} height={icon.height} onResize={(change, keep) => figure?.resize(change, keep)} />
              <OpacityRow opacity={icon.opacity} onChange={(opacity) => figure?.change({ opacity })} />
              <LabelTextRows figure={figure} icon={icon} />
              <FrameRow figure={figure} icon={icon} />
            </PropRows>
          </IconTabs>
          {library && onReport && <ReportIconButton onClick={() => onReport(library)} />}
        </aside>
      )}
    </div>
  )
}

const OpenTab = createContext<(tab: Tab) => void>(() => undefined)

type Tab = 'icon' | 'frame' | 'text'

function IconTabs({ figure, icon, children }: { figure: FigureCanvas | null; icon: SelectionInfo; children: ReactNode }) {
  const { t } = useTranslation('canvas')
  const [tab, setTab] = useState<Tab>('icon')
  const textTab = useRef<HTMLDivElement>(null)
  usePanelTab((open) => open === 'icon-frame' && setTab('frame'))
  if (icon.frame === undefined) return children
  return (
    <OpenTab value={setTab}>
      <Tabs
        label={t('icons.properties')}
        value={tab === 'text' && !icon.frame ? 'frame' : tab}
        onValueChange={(value) => {
          setTab(value === 'frame' || value === 'text' ? value : 'icon')
          if (value !== 'text' || tab === 'text') return
          setTimeout(() => {
            const box = textTab.current?.querySelector('textarea')
            box?.focus()
            box?.setSelectionRange(box.value.length, box.value.length)
          })
        }}
        tabs={[{ value: 'icon', label: t('icons.tabIcon') }, { value: 'frame', label: t('icons.tabFrame') }, ...(icon.frame ? [{ value: 'text', label: t('icons.tabText') }] : [])]}
      >
        <TabsPanel value="icon">{children}</TabsPanel>
        <TabsPanel value="frame">
          <PropRows className="gap-y-3.5 [&_[data-wide-label]]:-mb-2">
            <FrameRows figure={figure} icon={icon} />
          </PropRows>
        </TabsPanel>
        {icon.frame && (
          <TabsPanel value="text">
            <div ref={textTab}>
              <CaptionTextRows figure={figure} icon={icon} />
            </div>
          </TabsPanel>
        )}
      </Tabs>
    </OpenTab>
  )
}

function FrameRow({ figure, icon }: { figure: FigureCanvas | null; icon: SelectionInfo }) {
  const { t } = useTranslation('canvas')
  const openTab = use(OpenTab)
  if (icon.frame !== null) return null
  return (
    <PropRow id="Frame" label={t('icons.frame')} wide>
      <Button
        className="h-10 w-full gap-2 text-sm"
        data-feature-tip="add-frame"
        onClick={() => {
          figure?.addFrame()
          openTab('frame')
        }}
      >
        <SquarePlus className="size-5" aria-hidden="true" />
        {t('icons.addFrame')}
      </Button>
    </PropRow>
  )
}

const WHEEL = ['#0072b2', '#e69f00', '#009e73', '#cc79a7']

function ColorWheel({ mode }: { mode: ColorMode }) {
  const at = (deg: number) => {
    const a = ((deg - 90) * Math.PI) / 180
    return `${(8 + 7 * Math.cos(a)).toFixed(2)} ${(8 + 7 * Math.sin(a)).toFixed(2)}`
  }
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true">
      {WHEEL.map((color, i) => (
        <path key={color} d={`M8 8L${at(i * 90)}A7 7 0 0 1 ${at((i + 1) * 90)}Z`} fill={modeColor(color, mode)} />
      ))}
      <circle cx="8" cy="8" r="7" fill="none" stroke="rgb(0 0 0 / 0.15)" />
    </svg>
  )
}

function lightBacking(icon: SelectionInfo): string | undefined {
  const library = icon.iconId ? iconById(icon.iconId) : undefined
  return library && needsLightBacking(library) ? 'dark:rounded-sm dark:bg-white dark:p-[6%]' : undefined
}

function StyleRow({ figure, icon }: { figure: FigureCanvas | null; icon: SelectionInfo }) {
  const { t } = useTranslation('canvas')
  const id = icon.iconId
  const versions = id ? ICON_STYLES.flatMap((style) => {
    const version = styleVersion(id, style)
    return version ? [{ style, id: version }] : []
  }) : []
  if (!id || versions.length < 2) return null
  const own = styleOf(id)
  const options = versions.map(({ style, id: version }) => ({ style, id: style === own ? id : version }))
  return (
    <PropRow id="Style" label={t('icons.style')} wide>
      <OptionCards
        compact
        label={t('icons.style')}
        value={own}
        onValueChange={(style) => {
          const next = options.find((option) => option.style === style)?.id
          if (next) void figure?.swapIcon(next)
        }}
        options={options.map(({ style, id: version }) => {
          const library = iconById(version)
          return { value: style, label: t(`icons.styles.${style}`), picture: <LibraryPicture iconId={version} className={library && needsLightBacking(library) ? 'dark:rounded-sm dark:bg-white dark:p-[6%]' : undefined} /> }
        })}
        className="min-w-0 flex-1"
      />
    </PropRow>
  )
}

const KNOWN_COATS = ['agouti-gray', 'agouti-golden', 'brown', 'black', 'gray', 'white', 'hooded'] as const
const isKnownCoat = (coat: string): coat is (typeof KNOWN_COATS)[number] => (KNOWN_COATS as readonly string[]).includes(coat)

function CoatRow({ figure, icon }: { figure: FigureCanvas | null; icon: SelectionInfo }) {
  const { t } = useTranslation('canvas')
  const coats = icon.iconId ? coatVersions(icon.iconId, allLibraryIcons.map((library) => library.id)) : undefined
  const current = coats?.find((coat) => coat.current)
  if (!coats || !current) return null
  const backing = lightBacking(icon)
  return (
    <PropRow id="Coat" label={t('icons.coat')} wide>
      <OptionCards
        compact
        label={t('icons.coat')}
        value={current.id}
        onValueChange={(id) => void figure?.swapIcon(id)}
        options={coats.map(({ id, coat }) => ({ value: id, label: isKnownCoat(coat) ? t(`icons.coats.${coat}`) : coatLabel(coat), picture: <LibraryPicture iconId={id} className={backing} /> }))}
        className={cn('min-w-0 flex-1', coats.length > 4 && 'grid-flow-row grid-cols-3')}
      />
    </PropRow>
  )
}

function LettersRow({ figure, icon }: { figure: FigureCanvas | null; icon: SelectionInfo }) {
  const { t } = useTranslation('canvas')
  const versions = icon.iconId ? letterVersions(icon.iconId) : undefined
  if (!versions) return null
  const backing = lightBacking(icon)
  const picture = (id: string) => <LibraryPicture iconId={id} className={backing} />
  return (
    <PropRow id="Letters" label={t('icons.letters')} top>
      <OptionCards
        compact
        label={t('icons.letters')}
        value={versions.letters ? 'on' : 'off'}
        onValueChange={(value) => void figure?.swapIcon(value === 'on' ? versions.with : versions.without)}
        options={[
          { value: 'off', label: t('icons.none'), picture: picture(versions.without) },
          { value: 'on', label: t('icons.letters'), picture: picture(versions.with) },
        ]}
        className="min-w-0 flex-1"
      />
    </PropRow>
  )
}

function SignsRow({ figure, icon }: { figure: FigureCanvas | null; icon: SelectionInfo }) {
  const { t } = useTranslation('canvas')
  const versions = icon.iconId ? signVersions(icon.iconId) : undefined
  if (!versions) return null
  const backing = lightBacking(icon)
  const picture = (id: string) => <LibraryPicture iconId={id} className={backing} />
  return (
    <PropRow id="Signs" label={t('icons.signs')} top>
      <OptionCards
        compact
        label={t('icons.signs')}
        value={versions.signs ? 'on' : 'off'}
        onValueChange={(value) => void figure?.swapIcon(value === 'on' ? versions.with : versions.without)}
        options={[
          { value: 'off', label: t('icons.none'), picture: picture(versions.without) },
          { value: 'on', label: t('icons.signs'), picture: picture(versions.with) },
        ]}
        className="min-w-0 flex-1"
      />
    </PropRow>
  )
}

function LabelTextRows({ figure, icon }: { figure: FigureCanvas | null; icon: SelectionInfo }) {
  const { t } = useTranslation('canvas')
  const memory = useRef(newLineMemory())
  const slot = icon.slot
  const text = slot?.text ?? ''
  if (!slot) return null
  const lines = lineCount(text)
  return (
    <>
      <PropRow id="Show text" label={t('icons.showText')}>
        <Toggle
          variant="bar"
          label={t('icons.showText')}
          hideLabel
          checked={slot.shown}
          offIcon={<TypeOff />}
          onIcon={<Type className="size-4" strokeWidth={2.25} />}
          onCheckedChange={(shown) => void figure?.setIconText(text, shown)}
          className="min-w-0 flex-1"
        />
      </PropRow>
      <PropRow id="Lines" label={t('icons.lines')} top>
        <OptionCards
          compact
          label={t('icons.lines')}
          value={String(Math.min(lines, MAX_LABEL_LINES))}
          onValueChange={(next) => void figure?.setIconText(changeLineCount(text, Number(next), memory.current), slot.shown)}
          options={Array.from({ length: MAX_LABEL_LINES }, (_, i) => {
            const n = i + 1
            return { value: String(n), label: t('icons.lineCount', { count: n }), picture: <LinesPicture lines={n} /> }
          })}
          className="min-w-0 flex-1"
        />
      </PropRow>
      <PropRow id="Label text" label={t('icons.labelText')} top>
        <LiveTextArea
          label={t('icons.labelText')}
          value={text}
          placeholder={t('icons.labelTextPlaceholder')}
          rows={MAX_LABEL_LINES}
          maxLines={MAX_LABEL_LINES}
          enterIsNewLine
          className="max-h-[6.5rem] min-w-0 flex-1"
          onType={(next) => void figure?.setIconText(next, slot.shown, false)}
          onDone={() => figure?.saveIconText()}
        />
      </PropRow>
    </>
  )
}

function LinesPicture({ lines }: { lines: number }) {
  return (
    <svg viewBox="0 0 28 22" aria-hidden="true">
      <rect x="1" y="1" width="26" height="20" rx="2" fill="#fff" stroke="currentColor" strokeOpacity="0.4" />
      {Array.from({ length: lines }, (_, i) => {
        const gap = 14 / Math.max(lines, 2)
        const y = 11 - ((lines - 1) * gap) / 2 + i * gap
        return <line key={i} x1={i % 2 ? 8 : 6} x2={i % 2 ? 20 : 22} y1={y} y2={y} stroke="#20242a" strokeWidth="1.6" strokeLinecap="round" />
      })}
    </svg>
  )
}

function TypeOff() {
  return (
    <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth={2.25} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 7V4h16v3M12 4v16M9 20h6" />
      <path d="M3 21 21 3" />
    </svg>
  )
}

function LibraryPicture({ iconId, className }: { iconId: string; className?: string }) {
  const svg = useIconSvg(iconId)
  return svg ? <img src={`data:image/svg+xml;utf8,${encodeURIComponent(svg)}`} alt="" className={cn('size-full object-contain dark:brightness-(--page-dim)', className)} /> : <Skeleton className="size-full" />
}

function ColorModeRow({ figure, icon }: { figure: FigureCanvas | null; icon: SelectionInfo }) {
  const { t } = useTranslation('canvas')
  const modes: { value: ColorMode; label: string; picture: ReactNode }[] = [
    { value: 'rgb', label: t('icons.color'), picture: <ColorWheel mode="rgb" /> },
    { value: 'gray', label: t('icons.grayscale'), picture: <ColorWheel mode="gray" /> },
  ]
  return (
    <PropRow id="Color mode" label={t('icons.colorMode')}>
      <SegmentedToggle label={t('icons.colorMode')} showLabels options={modes} value={icon.colorMode ?? 'rgb'} onValueChange={(mode) => figure?.setIconColorMode(mode)} className="h-9 min-w-0 flex-1" />
    </PropRow>
  )
}
