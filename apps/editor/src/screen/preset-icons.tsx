type IconProps = { className?: string }

const DOTS = [
  [6, 15],
  [9, 18],
  [12, 16],
  [15, 9],
  [18, 7],
] as const

function Dots() {
  return DOTS.map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r="1.6" fill="currentColor" stroke="none" />)
}

export const DashedLineOffIcon = ({ className }: IconProps) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round">
    <Dots />
  </svg>
)

export const DashedLineOnIcon = ({ className }: IconProps) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth={1.25} strokeLinecap="round">
    <path d="M3 12H21" strokeDasharray="2 2.5" />
    <path d="M13.5 3V21" strokeDasharray="2 2.5" />
    <Dots />
  </svg>
)

export const ValuesOffIcon = ({ className }: IconProps) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round">
    <path d="M3 15H21" strokeDasharray="2 2.5" />
  </svg>
)

export const ValuesOnIcon = ({ className }: IconProps) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round">
    <path d="M3 15H21" strokeDasharray="2 2.5" />
    <path d="M12 10.5H21" strokeWidth={2.5} />
  </svg>
)
