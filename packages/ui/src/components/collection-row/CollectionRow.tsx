import { ChevronRight } from 'lucide-react'
import type { ComponentProps, ReactNode } from 'react'
import { cn } from '../../lib/cn'

export function CollectionRow({ name, picture, selected, count, pictureClassName, className, ...props }: Omit<ComponentProps<'button'>, 'children'> & { name: string; picture: ReactNode; selected: boolean; count?: number; pictureClassName?: string }) {
  return <button type="button" aria-pressed={selected} className={cn('flex h-14 w-full items-center gap-3 rounded-md border px-2 text-left text-xs font-medium transition-colors hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary', selected ? 'border-primary bg-primary-subtle text-primary-subtle-foreground' : 'border-border', className)} {...props}>
    <span aria-hidden="true" className={cn('grid size-10 shrink-0 place-items-center [&>*]:size-full', pictureClassName)}>{picture}</span><span className="min-w-0 flex-1 truncate">{name}</span>
    {count !== undefined && <><span className="text-muted-foreground tabular-nums">{count}</span><ChevronRight aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" /></>}
  </button>
}
