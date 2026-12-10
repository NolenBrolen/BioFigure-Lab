import { useId } from 'react'

import { cn } from '../../lib/cn'

export function ShapesToolIcon({ className }: { className?: string }) {
  const mask = useId()
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={cn('size-6', className)}>
      <mask id={mask}>
        <rect width="24" height="24" fill="#fff" stroke="none" />
        <rect x="8" y="8" width="16" height="16" rx="3" fill="#000" stroke="none" />
      </mask>
      <circle cx="9" cy="9" r="6" mask={`url(#${mask})`} />
      <rect x="10" y="10" width="11" height="11" rx="2" />
    </svg>
  )
}
