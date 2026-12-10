import { resources, tFor } from '@biofigure-lab/i18n'
import { useTranslation } from '@biofigure-lab/i18n/react'
import { CollectionRow } from '@biofigure-lab/ui/components/collection-row/CollectionRow'
import { IconButton } from '@biofigure-lab/ui/components/icon-button/IconButton'
import { SearchField } from '@biofigure-lab/ui/components/search-field/SearchField'
import { cn } from '@biofigure-lab/ui/lib/cn'
import { ChevronLeft } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'

import { emitAppEvent } from '../app-events'
import { blockSvg, comparisonOfSpaces, emptyPanel, experimentTimeline, figureGrid, figureGridSvg, graphicalAbstract, labeledIcon, panelWithIcons, pathwayCascade, processOfSpaces, sequenceOfSpaces, wellPlate, zoomInset, type Block } from '../editor/blocks'
import type { FigureCanvas, SelectionInfo } from '../editor/FigureCanvas'
import { GRID_LAYOUTS } from '../editor/grid-block'
import { legendSvg, loadStartIcons, startLegend } from '../editor/legend-block'
import { scaleBarSvg, startScaleBar } from '../editor/scale-bar'
import { plateSvg } from '../editor/well-plate'
import { KIND_ICONS, KindIcon } from './block-kind-icons'
import { LegendProperties } from './LegendProperties'
import { LEGEND_BLOCKS } from './legend-cards'
import { MyBlocks, type MyBlocksSource } from './MyBlocks'
import { ScaleBarProperties } from './ScaleBarProperties'
import { SCALE_BAR_BLOCKS } from './scale-bar-cards'
import { AbstractProperties } from './AbstractProperties'
import { ComparisonProperties } from './ComparisonProperties'
import { CalloutProperties } from './CalloutProperties'
import { GridProperties } from './GridProperties'
import { PanelProperties } from './PanelProperties'
import { PathwayProperties } from './PathwayProperties'
import { PlateProperties } from './PlateProperties'
import { SequenceProperties } from './SequenceProperties'
import { TimelineProperties } from './TimelineProperties'

const SHOW_TIP: Record<string, string> = { sequences: 'blocks', 'sequence-arrows': 'sequences' }

export type BlockCardInfo = { id: string; name: string; title: string; make: (center: { x: number; y: number }) => Block; picture?: () => string }
const tc = tFor('canvas')

type CardKey = keyof (typeof resources)['en']['canvas']['blocks']['cards']

const card = (id: string, key: CardKey, rest: Pick<BlockCardInfo, 'make' | 'picture'>): BlockCardInfo => ({
  id,
  get name() {
    return tc(`blocks.cards.${key}.name`)
  },
  get title() {
    return tc(`blocks.cards.${key}.title`)
  },
  ...rest,
})

export type BlockKind = {
  id: string
  name: string
  blocks: readonly BlockCardInfo[]
  smallCards?: boolean
}

export const BLOCK_KINDS: readonly BlockKind[] = [
  {
    id: 'panels',
    get name() {
      return tc('blocks.kinds.panels')
    },
    blocks: [
      card('panel', 'panel', { make: emptyPanel  }),
      card('panel-icons', 'panelIcons', { make: (center) => panelWithIcons(center, 3)  }),
      card('comparison-versus', 'comparisonVersus', { make: comparisonOfSpaces('versus')  }),
      card('comparison-change', 'comparisonChange', { make: comparisonOfSpaces('change')  }),
    ],
  },
  {
    id: 'sequences',
    get name() {
      return tc('blocks.kinds.sequences')
    },
    blocks: [
      card('sequence-arrows', 'sequenceArrows', { make: sequenceOfSpaces('arrows')  }),
      card('sequence-timeline', 'sequenceTimeline', { make: sequenceOfSpaces('timeline')  }),
      card('sequence-cards', 'sequenceCards', { make: sequenceOfSpaces('cards')  }),
      card('sequence-ribbon', 'sequenceRibbon', { make: sequenceOfSpaces('ribbon')  }),
    ],
  },
  {
    id: 'experiment-timeline',
    get name() {
      return tc('blocks.kinds.experimentTimeline')
    },
    blocks: [
      card('timeline-lanes', 'timelineLanes', { make: experimentTimeline('lanes')  }),
      card('timeline-ruler', 'timelineRuler', { make: experimentTimeline('ruler')  }),
      card('timeline-pins', 'timelinePins', { make: experimentTimeline('pins')  }),
    ],
  },
  {
    id: 'cycle',
    get name() {
      return tc('blocks.kinds.cycle')
    },
    blocks: [
      card('cycle-ring', 'cycleRing', { make: processOfSpaces('ring')  }),
      card('cycle-segments', 'cycleSegments', { make: processOfSpaces('segments')  }),
      card('cycle-loop', 'cycleLoop', { make: processOfSpaces('loop')  }),
    ],
  },
  {
    id: 'branching',
    get name() {
      return tc('blocks.kinds.branching')
    },
    blocks: [
      card('branch-tree', 'branchTree', { make: processOfSpaces('tree')  }),
      card('branch-fan', 'branchFan', { make: processOfSpaces('fan')  }),
      card('branch-rows', 'branchRows', { make: processOfSpaces('rows')  }),
    ],
  },
  {
    id: 'abstracts',
    get name() {
      return tc('blocks.kinds.abstracts')
    },
    blocks: [
      card('abstract-cards', 'abstractCards', { make: graphicalAbstract('cards')  }),
      card('abstract-chevrons', 'abstractChevrons', { make: graphicalAbstract('chevrons')  }),
      card('abstract-spotlight', 'abstractSpotlight', { make: graphicalAbstract('spotlight')  }),
    ],
  },
  {
    id: 'zoom-insets',
    get name() {
      return tc('blocks.kinds.zoomInsets')
    },
    blocks: [
      card('callout-lens', 'calloutLens', { make: zoomInset('lens')  }),
      card('callout-frame', 'calloutFrame', { make: zoomInset('frame')  }),
      card('callout-pin', 'calloutPin', { make: zoomInset('pin')  }),
    ],
  },
  {
    id: 'labels',
    get name() {
      return tc('blocks.kinds.labels')
    },
    blocks: [
      card('callout-plain', 'calloutPlain', { make: labeledIcon('plain')  }),
      card('callout-chips', 'calloutChips', { make: labeledIcon('chips')  }),
      card('callout-numbers', 'calloutNumbers', { make: labeledIcon('numbers')  }),
    ],
  },
  {
    id: 'pathways',
    get name() {
      return tc('blocks.kinds.pathways')
    },
    blocks: [
      card('pathway-cutout', 'pathwayCutout', { make: pathwayCascade('cutout')  }),
      card('pathway-cards', 'pathwayCards', { make: pathwayCascade('cards')  }),
      card('pathway-bands', 'pathwayBands', { make: pathwayCascade('bands')  }),
    ],
  },
  {
    id: 'graph-layouts',
    get name() {
      return tc('blocks.kinds.graphLayouts')
    },
    blocks: GRID_LAYOUTS.map((layout) => ({
      id: `grid-${layout.id}`,
      get name() {
        return layout.name
      },
      get title() {
        return tc('blocks.graphLayoutTitle', { name: layout.name })
      },
      make: figureGrid(layout.id),
      picture: () => figureGridSvg(layout.id),
    })),
  },
  {
    id: 'legends',
    get name() {
      return tc('blocks.kinds.legends')
    },
    smallCards: true,
    blocks: LEGEND_BLOCKS.map((block) => ({ id: block.id, name: block.name, title: block.title, make: block.make, picture: () => legendSvg(startLegend(block.look)) })),
  },
  {
    id: 'scale-bars',
    get name() {
      return tc('blocks.kinds.scaleBars')
    },
    smallCards: true,
    blocks: SCALE_BAR_BLOCKS.map((block) => ({ id: block.id, name: block.name, title: block.title, make: block.make, picture: () => scaleBarSvg(startScaleBar(block.look)) })),
  },
  {
    id: 'well-plates',
    get name() {
      return tc('blocks.kinds.wellPlates')
    },
    blocks: [
      card('plate-plate', 'platePlate', { make: wellPlate('plate'), picture: () => plateSvg('plate')  }),
      card('plate-grid', 'plateGrid', { make: wellPlate('grid'), picture: () => plateSvg('grid')  }),
      card('plate-labeled', 'plateLabeled', { make: wellPlate('labeled'), picture: () => plateSvg('labeled')  }),
    ],
  },
]

function searchWords(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/(\d)\s*(?:×|x(?!\p{L}))\s*/gu, '$1x')
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)
}

export function blockMatches(block: BlockCardInfo, kind: BlockKind, query: string): boolean {
  const parts = searchWords(`${block.name} ${kind.name} ${block.title}`)
  return searchWords(query).every((word) => parts.some((part) => part.startsWith(word)))
}

function BlockCard({ name, title, svg, large, tip, onClick }: { name: string; title: string; svg: string; large: boolean; tip?: string; onClick: () => void }) {
  return (
    <button
      type="button"
      data-feature-tip={tip === 'sequences' ? tip : undefined}
      data-feature-tip-show={tip}
      title={title}
      onClick={onClick}
      className="flex flex-col gap-1.5 rounded-md border border-border-strong bg-panel p-1.5 text-muted-foreground transition-colors duration-(--duration-instant) hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
    >
      <span
        className={cn(
          'flex w-full items-center justify-center overflow-hidden rounded-sm bg-white dark:brightness-(--page-dim)',
          large ? 'p-4 [&>svg]:block [&>svg]:h-auto [&>svg]:max-h-64 [&>svg]:w-full' : 'aspect-[3/2] p-2.5',
        )}
        dangerouslySetInnerHTML={{ __html: svg }}
      />
      <span className={cn('leading-tight', large ? 'text-sm' : 'text-xs')}>{name}</span>
    </button>
  )
}

function KindPicture({ svg }: { svg: string }) {
  return <span className="block [&>svg]:block [&>svg]:size-full" dangerouslySetInnerHTML={{ __html: svg }} />
}

type Props = {
  figure: FigureCanvas | null
  panel?: SelectionInfo
  open: boolean
  onBack: () => void
  kinds?: readonly BlockKind[]
  mine?: MyBlocksSource
}

export function BlocksView({ figure, panel, open, onBack, kinds = BLOCK_KINDS, mine }: Props) {
  const { t, i18n } = useTranslation('canvas')
  const [iconsIn, setIconsIn] = useState(false)
  useEffect(() => {
    let live = true
    void loadStartIcons().then(() => live && setIconsIn(true))
    return () => {
      live = false
    }
  }, [])
  const pictures = useMemo(() => {
    void iconsIn
    return new Map(kinds.flatMap((kind) => kind.blocks.map((block) => [block.id, block.picture ? block.picture() : blockSvg(block.make({ x: 0, y: 0 }))] as const)))
  }, [kinds, iconsIn])

  const place = (block: BlockCardInfo) => {
    if (!figure) return
    figure.addBlock(block.make)
    emitAppEvent({ name: 'block_used', value: block.id })
  }

  const [query, setQuery] = useState('')
  const [kindId, setKindId] = useState<string | null>(null)
  const kind = kinds.find((each) => each.id === kindId)
  const searching = query.trim() !== ''
  const found = useMemo(
    () => (kind ? [kind] : kinds).map((each) => ({ ...each, blocks: each.blocks.filter((block) => blockMatches(block, each, query)) })).filter((each) => each.blocks.length > 0),
    [kind, kinds, query, i18n.language],
  )

  const fresh = mine?.fresh
  const [shownFresh, setShownFresh] = useState<string>()
  if (fresh && fresh !== shownFresh) {
    setShownFresh(fresh)
    setKindId(null)
    setQuery('')
  }

  const list = useRef<HTMLDivElement>(null)
  const focusNext = useRef<string | null>(null)
  useEffect(() => {
    const target = focusNext.current
    if (!target) return
    focusNext.current = null
    list.current?.querySelector<HTMLElement>(target)?.focus()
  }, [kindId])
  const openKind = (id: string) => {
    focusNext.current = '[data-back]'
    setKindId(id)
    setQuery('')
  }
  const closeKind = () => {
    focusNext.current = `[data-kind="${kindId}"]`
    setKindId(null)
    setQuery('')
  }

  return (
    <aside aria-label={t('blocks.panel')} className="flex min-h-0 flex-col overflow-y-auto bg-panel [scrollbar-gutter:stable]">
      {open && panel?.abstract ? (
        <AbstractProperties figure={figure} abstract={panel} onBack={onBack} />
      ) : open && panel?.comparison ? (
        <ComparisonProperties figure={figure} selection={panel} onBack={onBack} />
      ) : open && panel?.kind === 'scalebar' ? (
        <ScaleBarProperties figure={figure} bar={panel} onBack={onBack} />
      ) : open && panel?.kind === 'legend' ? (
        <LegendProperties figure={figure} legend={panel} onBack={onBack} />
      ) : open && panel?.kind === 'plate' ? (
        <PlateProperties figure={figure} plate={panel} onBack={onBack} />
      ) : open && panel?.kind === 'timeline' ? (
        <TimelineProperties figure={figure} timeline={panel} onBack={onBack} />
      ) : open && panel?.pathway ? (
        <PathwayProperties figure={figure} selection={panel} onBack={onBack} />
      ) : open && panel?.kind === 'sequence' ? (
        <SequenceProperties figure={figure} sequence={panel} onBack={onBack} />
      ) : open && panel?.kind === 'callout' ? (
        <CalloutProperties figure={figure} callout={panel} onBack={onBack} />
      ) : open && panel ? (
        panel.grid ? <GridProperties figure={figure} grid={panel} onBack={onBack} /> : <PanelProperties figure={figure} panel={panel} onBack={onBack} />
      ) : (
        <div ref={list} className="flex flex-col">
          {kind ? (
            <div className="flex h-12 shrink-0 items-center gap-2 px-2">
              <IconButton icon={ChevronLeft} label={t('blocks.backToKinds')} data-back="" onClick={closeKind} />
              <h2 className="min-w-0 truncate text-sm font-semibold">{kind.name}</h2>
            </div>
          ) : (
            <h2 className="flex h-12 shrink-0 items-center px-3 text-sm font-semibold">{t('blocks.heading')}</h2>
          )}
          <div className="p-3 pt-0 pb-2">
            <SearchField label={t('blocks.search')} placeholder={t('blocks.search')} value={query} onValueChange={setQuery} />
          </div>
          <div className="px-3 pb-3">
            {found.length === 0 && <p className="pt-4 text-center text-xs text-muted-foreground">{t('blocks.noMatch', { query })}</p>}
            {!kind && !searching ? (
              <>
                {mine && <MyBlocks {...mine} figure={figure} />}
                <nav aria-label={t('blocks.kindsNav')} className="flex flex-col gap-2 pt-2">
                  {kinds.map((each) => (
                    <CollectionRow
                      key={each.id}
                      data-kind={each.id}
                      data-feature-tip-show={SHOW_TIP[each.id]}
                      name={each.name}
                      count={each.blocks.length}
                      selected={false}
                      pictureClassName={cn('h-10 w-14 overflow-hidden rounded-sm border border-border bg-white dark:brightness-(--page-dim)', !KIND_ICONS[each.id] && 'p-1')}
                      picture={KIND_ICONS[each.id] ? <KindIcon>{KIND_ICONS[each.id]}</KindIcon> : <KindPicture svg={pictures.get(each.blocks[0]?.id ?? '') ?? ''} />}
                      onClick={() => openKind(each.id)}
                    />
                  ))}
                </nav>
              </>
            ) : (
              found.map((each) => (
                <section key={each.id} aria-label={each.name} className="pt-2">
                  {!kind && <h3 className="section-label mb-2 flex h-7 items-center">{each.name}</h3>}
                  <div className={cn('grid gap-2', kind && !kind.smallCards ? 'grid-cols-1' : 'grid-cols-2')}>
                    {each.blocks.map((block) => (
                      <BlockCard key={block.id} name={block.name} title={block.title} svg={pictures.get(block.id) ?? ''} large={!!kind && !kind.smallCards} tip={SHOW_TIP[block.id]} onClick={() => place(block)} />
                    ))}
                  </div>
                </section>
              ))
            )}
          </div>
        </div>
      )}
    </aside>
  )
}
