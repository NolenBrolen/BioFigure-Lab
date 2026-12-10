import { useTranslation } from '@biofigure-lab/i18n/react'
import { TextArea } from '@biofigure-lab/ui/components/text-area/TextArea'

import type { ChartData } from '../editor/chart-model'
import { countsFromLists, parseNames, REGIONS_2, REGIONS_3, SET_LETTERS, setName, vennSettings, type VennRegion, type VennSettings } from '../editor/chart-venn'
import { Segmented } from './ChartProperties'
import { LiveField, ValueField } from './HeatmapProperties'
import { PropNote, PropRow } from './properties-pane'

type Props = {
  chart: ChartData
  onChange: (patch: Partial<ChartData>, save?: boolean) => void
  onSave: () => void
}

function useRegionLabel() {
  const { t } = useTranslation('properties')
  return (region: VennRegion) => (region.length === 1 ? t('venn.only', { letter: region }) : region.length === 2 ? t('venn.both', { a: region[0], b: region[1] }) : t('venn.allThree'))
}

function renameSet(chart: ChartData, i: number, name: string): ChartData['groups'] {
  const groups = [...chart.groups]
  while (groups.length <= i) groups.push({ name: '', values: [] })
  const group = groups[i]
  if (group) groups[i] = { ...group, name }
  return groups
}

export function VennDataRows({ chart, onChange, onSave }: Props) {
  const { t } = useTranslation('properties')
  const regionLabel = useRegionLabel()
  const s = vennSettings(chart)
  const set = (patch: Partial<VennSettings>, save?: boolean) => onChange({ venn: { ...s, ...patch } }, save)
  const letters = SET_LETTERS.slice(0, s.sets)
  const regions = s.sets === 2 ? REGIONS_2 : REGIONS_3
  return (
    <>
      <PropRow id="Sets" label={t('venn.sets')}>
        <div className="min-w-0 flex-1">
          <Segmented
            label={t('venn.howManySets')}
            value={String(s.sets)}
            options={[
              { id: '2', name: '2' },
              { id: '3', name: '3' },
            ]}
            onChange={(n) => set({ sets: n === '2' ? 2 : 3 })}
          />
        </div>
      </PropRow>
      <PropRow id="Input" label={t('venn.input')}>
        <div className="min-w-0 flex-1">
          <Segmented
            label={t('venn.input')}
            value={s.input}
            options={[
              { id: 'counts', name: t('venn.counts'), hint: t('venn.countsHint') },
              { id: 'lists', name: t('venn.lists'), hint: t('venn.listsHint') },
            ]}
            onChange={(input) => set(input === 'counts' && s.input === 'lists' ? { input, counts: countsFromLists(s.lists, s.sets) } : { input })}
          />
        </div>
      </PropRow>
      {letters.map((letter, i) => (
        <PropRow key={letter} id={`Set ${letter}`} label={t('venn.setN', { letter })}>
          <div className="min-w-0 flex-1">
            <LiveField label={t('venn.nameOfSet', { letter })} placeholder={setName({ ...chart, groups: [] }, i)} value={chart.groups[i]?.name ?? ''} onType={(name) => onChange({ groups: renameSet(chart, i, name) }, false)} onDone={onSave} />
          </div>
        </PropRow>
      ))}
      {s.input === 'counts'
        ? regions.map((region) => (
            <PropRow key={region} id={`Region ${region}`} label={regionLabel(region)}>
              <div className="min-w-0 flex-1">
                <ValueField label={t('venn.countIn', { region: regionLabel(region) })} value={s.counts[region]} onCommit={(n) => set({ counts: { ...s.counts, [region]: Math.max(0, Math.round(n)) } })} />
              </div>
            </PropRow>
          ))
        : letters.map((letter, i) => (
            <PropRow key={letter} id={`List ${letter}`} label={t('venn.listOf', { name: setName(chart, i) })} wide hideLabel>
              <div className="min-w-0 flex-1" onBlur={onSave}>
                <TextArea
                  label={t('venn.listOf', { name: setName(chart, i) })}
                  description={t('venn.nNames', { count: parseNames(s.lists[i] ?? '').length })}
                  placeholder={t('venn.onePerLine')}
                  rows={4}
                  value={s.lists[i] ?? ''}
                  onValueChange={(text) => {
                    const lists: VennSettings['lists'] = [...s.lists]
                    lists[i] = text
                    set({ lists }, false)
                  }}
                />
              </div>
            </PropRow>
          ))}
      {s.input === 'lists' && <PropNote>{t('venn.sameSpelling')}</PropNote>}
      {s.sets === 2 && (
        <PropRow id="Circle sizes" label={t('venn.circleSizes')}>
          <div className="min-w-0 flex-1">
            <Segmented
              label={t('venn.circleSizes')}
              value={s.proportional ? 'count' : 'equal'}
              options={[
                { id: 'equal', name: t('venn.equal'), hint: t('venn.equalHint') },
                { id: 'count', name: t('venn.byCount'), hint: t('venn.byCountHint') },
              ]}
              onChange={(choice) => set({ proportional: choice === 'count' })}
            />
          </div>
        </PropRow>
      )}
    </>
  )
}

export function useVennSummary(chart: ChartData): string {
  const { t } = useTranslation('properties')
  const s = vennSettings(chart)
  return s.input === 'lists' ? t('venn.summaryLists', { n: s.sets }) : t('venn.summaryCounts', { n: s.sets })
}
