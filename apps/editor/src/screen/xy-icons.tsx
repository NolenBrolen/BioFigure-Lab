import type { ReactNode } from 'react'

import type { DotShape } from '../editor/chart-model'

type IconProps = { className?: string; strokeWidth?: number; 'aria-hidden'?: 'true' }

function DotPath({ shape, filled }: { shape: DotShape; filled: boolean }) {
  const paint = { fill: filled ? 'currentColor' : 'none', stroke: 'currentColor', strokeWidth: 1.75, strokeLinejoin: 'round' as const }
  if (shape === 'circle') return <circle cx="12" cy="12" r="6" {...paint} />
  if (shape === 'square') return <rect x="6.5" y="6.5" width="11" height="11" {...paint} />
  if (shape === 'triangle') return <path d="M12 5.5 19 17.5H5Z" {...paint} />
  return <path d="M12 4.5 19.5 12 12 19.5 4.5 12Z" {...paint} />
}

export const dotShapeIcon = (shape: DotShape, filled: boolean) =>
  function DotShapeIcon({ className }: IconProps) {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
        <DotPath shape={shape} filled={filled} />
      </svg>
    )
  }

export const FilledDotIcon = dotShapeIcon('circle', true)
export const OpenDotIcon = dotShapeIcon('circle', false)

const AXES = <path d="M4 4v16h16" />

export function IdentityOffIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {AXES}
      {[[9, 15], [12, 12], [15, 13], [18, 8]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="1.3" fill="currentColor" stroke="none" />)}
    </svg>
  )
}

export function IdentityOnIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {AXES}
      <path d="M6 18 20 4" strokeDasharray="2.5 2.5" />
      {[[9, 15], [12, 12], [15, 10], [18, 6]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="1.3" fill="currentColor" stroke="none" />)}
    </svg>
  )
}

const DOTS = [[7, 16], [10, 13], [13, 12], [16, 8], [19, 6]] as const
const fitDots = DOTS.map(([x, y]) => <circle key={x} cx={x} cy={y} r="1.3" fill="currentColor" stroke="none" />)

function FitSvg({ className, children }: IconProps & { children?: ReactNode }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {AXES}
      {children}
      {fitDots}
    </svg>
  )
}

export const FitNoneIcon = ({ className }: IconProps) => <FitSvg className={className} />
export const FitLinearIcon = ({ className }: IconProps) => (
  <FitSvg className={className}>
    <path d="M5 17.5 21 5" />
  </FitSvg>
)
export const BandOffIcon = FitLinearIcon
export const BandOnIcon = ({ className }: IconProps) => (
  <FitSvg className={className}>
    <path d="M5 15 21 2.5V7.5L5 20Z" fill="currentColor" fillOpacity={0.25} stroke="none" />
    <path d="M5 17.5 21 5" />
  </FitSvg>
)
export const FitCurveIcon = ({ className }: IconProps) => (
  <FitSvg className={className}>
    <path d="M5 17C10 17 10 6 15 6.5S19 6 21 6" />
  </FitSvg>
)
export const GuideOffIcon = FitCurveIcon
export const GuideOnIcon = ({ className }: IconProps) => (
  <FitSvg className={className}>
    <path d="M5 17C10 17 10 6 15 6.5S19 6 21 6" />
    <path d="M10.5 20V11.5H4" strokeDasharray="2 2" strokeWidth={1.25} />
  </FitSvg>
)
