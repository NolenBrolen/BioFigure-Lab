import { t } from '@biofigure-lab/i18n'
import { useTranslation } from '@biofigure-lab/i18n/react'
import { Button } from '@biofigure-lab/ui/components/button/Button'
import { Dialog, DialogClose } from '@biofigure-lab/ui/components/dialog/Dialog'
import { OptionCards } from '@biofigure-lab/ui/components/option-cards/OptionCards'
import { PageSizeIcon } from '@biofigure-lab/ui/components/page-size-icon/PageSizeIcon'
import { Skeleton } from '@biofigure-lab/ui/components/skeleton/Skeleton'
import { Tabs, TabsPanel } from '@biofigure-lab/ui/components/tabs/Tabs'
import { TemplateCards } from '@biofigure-lab/ui/components/template-cards/TemplateCards'
import { TextField } from '@biofigure-lab/ui/components/text-field/TextField'
import { useEffect, useRef, useState, type ReactElement, type ReactNode } from 'react'

import type { FigureFile, Template } from '../templates/templates'
import { DEFAULT_PAGE, defaultHeight, mmError, PAGE_PRESETS, parseMm, presetFor, type PageMm, type PagePresetId } from '../editor/page-size'

type Choice = PagePresetId | 'custom'

const presetOptions = () =>
  PAGE_PRESETS.map((preset) => ({
    value: preset.id,
    label: t(`pageSize.presets.${preset.id}`),
    detail: t('newFigure.sizeMm', { width: preset.page.width, height: preset.page.height }),
    picture: <PageSizeIcon width={preset.page.width} height={preset.page.height} />,
  }))

const FOCUS_ROOM = 4

function AnimatedHeight({ children }: { children: ReactNode }) {
  const inner = useRef<HTMLDivElement>(null)
  const [height, setHeight] = useState<number>()
  useEffect(() => {
    const element = inner.current
    if (!element) return
    const watch = new ResizeObserver(() => setHeight(element.offsetHeight + 2 * FOCUS_ROOM))
    watch.observe(element)
    return () => watch.disconnect()
  }, [])
  return (
    <div style={{ height }} className="-m-1 overflow-hidden p-1 transition-[height] duration-200 ease-enter">
      <div ref={inner}>{children}</div>
    </div>
  )
}

const previews = new Map<string, Promise<FigureFile>>()
const preview = (template: Template) => {
  let found = previews.get(template.id)
  if (!found) previews.set(template.id, (found = template.load()))
  return found
}

type NewFigureDialogProps = {
  templates?: readonly Template[]
  onCreateTemplate?: (template: Template) => void
  trigger?: ReactElement
  open?: boolean
  onOpenChange?: (open: boolean) => void
  onCreate: (page: PageMm) => void
  initial?: PageMm
  title?: string
  description?: string
  submitLabel?: string
}

const DIALOG_TIP = 'new-figure-dialog'
const POINT_AT = 'point'

export function NewFigureDialog({
  templates,
  onCreateTemplate,
  trigger,
  open: openProp,
  onOpenChange,
  onCreate,
  initial = DEFAULT_PAGE,
  title,
  description,
  submitLabel,
}: NewFigureDialogProps) {
  const { t } = useTranslation()
  const [openState, setOpenState] = useState(false)
  const open = openProp ?? openState
  const setOpen = (next: boolean) => {
    setOpenState(next)
    onOpenChange?.(next)
  }
  const [tab, setTab] = useState('blank')
  const [templateId, setTemplateId] = useState<string>()
  const [width, setWidth] = useState(String(initial.width))
  const [height, setHeight] = useState(String(initial.height))
  const [heightTyped, setHeightTyped] = useState(false)
  const [customPicked, setCustomPicked] = useState(false)
  const [tried, setTried] = useState(false)
  const [wasOpen, setWasOpen] = useState(open)
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) {
      setWidth(String(initial.width))
      setHeight(String(initial.height))
      setHeightTyped(false)
      setCustomPicked(false)
      setTried(false)
      setTab('blank')
      setTemplateId(undefined)
    }
  }

  const [pictures, setPictures] = useState<Record<string, string | undefined>>({})
  useEffect(() => {
    if (!open || tab !== 'template' || !templates) return
    for (const template of templates) {
      void preview(template).then(
        (file) => setPictures((all) => ({ ...all, [template.id]: file.thumbnail ?? file.slides[0]?.thumbnail })),
        () => undefined,
      )
    }
  }, [open, tab, templates])

  const typed = { width: parseMm(width), height: parseMm(height) }
  const preset = typed.width !== undefined && typed.height !== undefined ? presetFor({ width: typed.width, height: typed.height }) : undefined
  const choice: Choice = customPicked ? 'custom' : (preset ?? 'custom')

  const pick = (next: Choice) => {
    const picked = PAGE_PRESETS.find((item) => item.id === next)
    setCustomPicked(!picked)
    if (!picked) return
    setWidth(String(picked.page.width))
    setHeight(String(picked.page.height))
    setHeightTyped(false)
  }

  const changeWidth = (text: string) => {
    setWidth(text)
    setCustomPicked(false)
    const mm = parseMm(text)
    if (!heightTyped && mm !== undefined && !mmError(text)) setHeight(String(defaultHeight(mm)))
  }

  const create = () => {
    const template = templates?.find((item) => item.id === templateId)
    if (tab === 'template' && template && onCreateTemplate) {
      setOpen(false)
      onCreateTemplate(template)
      return
    }
    if (tab === 'template' && templates) return
    setTried(true)
    if (mmError(width) || mmError(height) || typed.width === undefined || typed.height === undefined) return
    setOpen(false)
    onCreate({ width: typed.width, height: typed.height })
  }

  const pageSizeFields = (
    <>
      <OptionCards
        label={t('newFigure.pageSize')}
        value={choice}
        onValueChange={pick}
        options={[
          ...presetOptions(),
          {
            value: 'custom',
            label: t('newFigure.custom'),
            detail: choice === 'custom' && typed.width !== undefined && typed.height !== undefined ? t('newFigure.sizeMm', { width: typed.width, height: typed.height }) : t('newFigure.customOwn'),
            picture: <PageSizeIcon width={typed.width ?? 0} height={typed.height ?? 0} dashed={choice !== 'custom'} />,
          },
        ]}
      />
      <div className="grid grid-cols-2 gap-3">
        <TextField label={t('newFigure.width')} suffix={t('newFigure.mm')} inputMode="decimal" value={width} onChange={(event) => changeWidth(event.target.value)} error={tried ? mmError(width) : undefined} />
        <TextField label={t('newFigure.height')} suffix={t('newFigure.mm')} inputMode="decimal" value={height} onChange={(event) => {
            setHeight(event.target.value)
            setHeightTyped(true)
            setCustomPicked(false)
          }} error={tried ? mmError(height) : undefined} />
      </div>
    </>
  )

  return (
    <Dialog
      title={title ?? t('newFigure.title')}
      description={description ?? t('newFigure.description')}
      trigger={trigger}
      size={tab === 'template' && templates ? 'wide' : 'default'}
      tip={DIALOG_TIP}
      open={open}
      onOpenChange={setOpen}
      actions={
        <>
          <DialogClose render={<Button className="tap-area">{t('newFigure.cancel')}</Button>} />
          <Button variant="primary" className="tap-area" data-feature-tip-show={DIALOG_TIP} data-feature-tip-dot={POINT_AT} type="submit" form="new-figure" disabled={!!templates && tab === 'template' && !templateId}>
            {submitLabel ?? t('newFigure.create')}
          </Button>
        </>
      }
    >
      <form
        id="new-figure"
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault()
          create()
        }}
      >
        {templates && onCreateTemplate ? (
          <Tabs
            label={t('newFigure.startFrom')}
            value={tab}
            onValueChange={setTab}
            tabs={[
              { value: 'blank', label: t('newFigure.blank') },
              { value: 'template', label: t('newFigure.fromTemplate') },
            ]}
            className="gap-4 pb-1"
          >
            <AnimatedHeight>
              <TabsPanel value="blank" className="flex flex-col gap-4 animate-panel-in">
                {pageSizeFields}
              </TabsPanel>
              <TabsPanel value="template" className="animate-panel-in">
                <TemplateCards
                  label={t('newFigure.template')}
                  value={templateId ?? ''}
                  onValueChange={setTemplateId}
                  options={templates.map((template) => ({
                    value: template.id,
                    label: template.name,
                    detail: template.detail,
                    picture: pictures[template.id] ? <img src={pictures[template.id]} alt="" /> : <Skeleton className="size-full" />,
                  }))}
                />
              </TabsPanel>
            </AnimatedHeight>
          </Tabs>
        ) : (
          pageSizeFields
        )}
      </form>
    </Dialog>
  )
}
