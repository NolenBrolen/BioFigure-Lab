import { useTranslation } from '@biofigure-lab/i18n/react'
import { Button } from '@biofigure-lab/ui/components/button/Button'
import { Flag } from 'lucide-react'

export function ReportIconButton({ onClick }: { onClick: () => void }) {
  const { t } = useTranslation()
  return (
    <div className="mt-auto flex px-3 pt-4 pb-3">
      <Button size="sm" variant="secondary" aria-label={t('reportIcon.label')} title={t('reportIcon.title')} onClick={onClick}>
        <Flag strokeWidth={2} aria-hidden="true" />
        {t('reportIcon.button')}
      </Button>
    </div>
  )
}
