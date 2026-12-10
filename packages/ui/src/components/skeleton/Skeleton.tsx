import { cva } from 'class-variance-authority'

import { cn } from '../../lib/cn'

const skeletonVariants = cva(
  [
    'block shrink-0 bg-skeleton bg-size-[200%_100%] motion-safe:animate-shimmer',
    'bg-[linear-gradient(90deg,var(--skeleton)_30%,var(--skeleton-highlight)_50%,var(--skeleton)_70%)]',
  ],
  {
    variants: {
      shape: {
        block: 'rounded-md',
        text: 'h-3 rounded-sm',
        circle: 'aspect-square rounded-full',
      },
    },
    defaultVariants: { shape: 'block' },
  },
)

export type SkeletonProps = {
  shape?: 'block' | 'text' | 'circle'
  /** Give it the size of the real content, e.g. `aspect-square` or `w-3/4`. */
  className?: string
}

export function Skeleton({ shape = 'block', className }: SkeletonProps) {
  return <span aria-hidden="true" className={cn(skeletonVariants({ shape }), className)} />
}
