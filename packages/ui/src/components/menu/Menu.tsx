import { ContextMenu as MenuPrimitive } from '@base-ui/react/context-menu'
import { Menu as DropdownPrimitive } from '@base-ui/react/menu'
import { Check, ChevronLeft, ChevronRight, type LucideIcon } from 'lucide-react'
import { createContext, Fragment, use, useState, type ReactElement, type ReactNode } from 'react'

import { cn } from '../../lib/cn'
import { formatShortcut } from '../../lib/shortcut'
import { usePhoneLayout } from '../../lib/use-media-query'

export type MenuAction = {
  label: string
  icon?: LucideIcon
  /** Written like "Mod+D" ("Mod" is Ctrl, or ⌘ on a Mac). */
  shortcut?: string
  /** Red, for actions that remove things. */
  danger?: boolean
  disabled?: boolean
  /** Why an icon item is grayed out: its tooltip says this instead of its name while it is `disabled`. */
  disabledReason?: string
  /** For a style that is on or off, like Strikethrough: shown pressed while on. Icon items only. */
  checked?: boolean
  onClick?: () => void
  /** Makes the row a link (Privacy policy). It opens in a new tab, so the figure you're working on stays put. */
  href?: string
  /** With `href`: open in this tab instead of a new one (pages of this site, like the admin pages). */
  sameTab?: boolean
  /** Makes the row open a smaller menu beside it on hover (Arrange: front, forward, backward, back). */
  submenu?: MenuAction[]
  /** Something other than an icon in front of the label (a flag). Replaces `icon`. */
  lead?: ReactNode
  /** Small gray text after the label, like the current choice ("English") on a row that opens a submenu. */
  detail?: string
  /** A small pill after the label ("Coming soon"). */
  badge?: string
  /** Makes the row one of a set where one is chosen (the languages): true shows a check and marks it chosen. Rows with `current` in one list form one group. */
  current?: boolean
}

export type MenuSection = {
  label: string
  showLabel?: boolean
  /**
   * `icons`: one row of icon-only buttons; `tiles`: a grid of bigger icon-only
   * tiles, four to a row. Their names show as tooltips for the mouse and are
   * read out by screen readers.
   */
  layout?: 'list' | 'icons' | 'tiles'
  actions: MenuAction[]
}

export type ContextMenuProps = {
  sections: MenuSection[]
  /** The area that opens the menu on right-click. */
  children: ReactElement
  onOpenChange?: (open: boolean) => void
  /** Where focus goes when the menu closes; `false` leaves it alone (a menu item that moves focus itself, like Rename). Asked at the moment of closing. */
  finalFocus?: boolean | (() => boolean)
}

export function ContextMenu({ sections, children, onOpenChange, finalFocus }: ContextMenuProps) {
  return (
    <MenuPrimitive.Root onOpenChange={onOpenChange}>
      <MenuPrimitive.Trigger render={children} />
      <MenuPrimitive.Portal>
        <MenuPrimitive.Positioner className="z-50 outline-none">
          <MenuPopup sections={sections} finalFocus={finalFocus} />
        </MenuPrimitive.Positioner>
      </MenuPrimitive.Portal>
    </MenuPrimitive.Root>
  )
}

export type DropdownMenuProps = {
  sections: MenuSection[]
  /** The button that opens the menu. */
  trigger: ReactElement
  /** Which side of the button the menu opens on. */
  side?: 'top' | 'bottom' | 'left' | 'right'
  align?: 'start' | 'center' | 'end'
  /** Something above the first group that isn't an action, like who is signed in. A line follows it. */
  header?: ReactNode
  /** Something below the last group that isn't an action, like small links. A line comes before it. Use Menu link items in it so the arrow keys reach them. */
  footer?: ReactNode
  /** Open from the start, for a menu mounted at the moment its button is pressed (see the icon library's tiles). */
  defaultOpen?: boolean
  /** Where focus goes when the menu closes; `false` leaves it alone (a menu item that moves focus itself, like Rename). Asked at the moment of closing. */
  finalFocus?: boolean | (() => boolean)
}

export function DropdownMenu({ sections, trigger, side = 'bottom', align = 'start', header, footer, defaultOpen, finalFocus }: DropdownMenuProps) {
  return (
    <DropdownPrimitive.Root defaultOpen={defaultOpen}>
      <DropdownPrimitive.Trigger render={trigger} />
      <DropdownPrimitive.Portal>
        <DropdownPrimitive.Positioner side={side} align={align} sideOffset={6} className="z-50 outline-none">
          <MenuPopup sections={sections} header={header} footer={footer} finalFocus={finalFocus} />
        </DropdownPrimitive.Positioner>
      </DropdownPrimitive.Portal>
    </DropdownPrimitive.Root>
  )
}

const NEW_TAB = { target: '_blank', rel: 'noopener noreferrer' } as const

const POPUP_CLASS = cn(
  'max-h-(--available-height) min-w-48 overflow-y-auto rounded-md border bg-popover p-1 text-sm text-popover-foreground shadow-md outline-none select-none',
  'origin-(--transform-origin) transition-[opacity,scale] duration-(--duration-fast) ease-enter',
  'data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0',
)

const ITEM_CLASS = 'flex h-7 phone:h-10 cursor-default items-center gap-2 rounded-sm px-2 outline-none data-disabled:opacity-50 data-highlighted:bg-accent'

const DrillContext = createContext<((action: MenuAction) => void) | null>(null)

function MenuPopup({ sections, header, footer, finalFocus }: { sections: MenuSection[]; header?: ReactNode; footer?: ReactNode; finalFocus?: boolean | (() => boolean) }) {
  const [drilled, setDrilled] = useState<MenuAction | null>(null)
  const phone = usePhoneLayout()
  if (phone && drilled?.submenu) {
    return (
      <MenuPrimitive.Popup
        className={POPUP_CLASS}
        finalFocus={finalFocus}
        onKeyDown={(event) => {
          if (event.key === 'ArrowLeft') {
            event.preventDefault()
            setDrilled(null)
          }
        }}
      >
        <MenuPrimitive.Item closeOnClick={false} onClick={() => setDrilled(null)} className={cn(ITEM_CLASS, 'font-medium')}>
          <ChevronLeft className="size-4 text-muted-foreground" strokeWidth={1.75} aria-hidden="true" />
          <span className="flex-1">{drilled.label}</span>
        </MenuPrimitive.Item>
        <MenuPrimitive.Separator className="my-1 h-px bg-border" />
        <SubmenuRows submenu={drilled.submenu} />
      </MenuPrimitive.Popup>
    )
  }
  return (
    <DrillContext value={phone ? setDrilled : null}>
      <MenuPrimitive.Popup className={POPUP_CLASS} finalFocus={finalFocus}>
        {header && (
          <>
            <div role="presentation">{header}</div>
            <MenuPrimitive.Separator className="my-1 h-px bg-border" />
          </>
        )}
        {sections.map((section, index) => (
          <Fragment key={section.label}>
            {index > 0 && <MenuPrimitive.Separator className="my-1 h-px bg-border" />}
            <MenuPrimitive.Group aria-label={section.showLabel ? undefined : section.label}>
              {section.showLabel && <MenuPrimitive.GroupLabel className="section-label px-2 pt-2 pb-1">{section.label}</MenuPrimitive.GroupLabel>}
              {section.layout === 'icons' ? (
                <div className="flex justify-between gap-0.5 px-1 pb-0.5">
                  {section.actions.map((action) => (
                    <IconItem key={action.label} action={action} />
                  ))}
                </div>
              ) : section.layout === 'tiles' ? (
                <div className="grid grid-cols-4 gap-1 p-1">
                  {section.actions.map((action) => (
                    <IconItem key={action.label} action={action} tile />
                  ))}
                </div>
              ) : (
                <ListRows actions={section.actions} />
              )}
            </MenuPrimitive.Group>
          </Fragment>
        ))}
        {footer && (
          <>
            <MenuPrimitive.Separator className="my-1 h-px bg-border" />
            <div role="presentation">{footer}</div>
          </>
        )}
      </MenuPrimitive.Popup>
    </DrillContext>
  )
}

function MenuItem({ action }: { action: MenuAction }) {
  if (action.submenu) return <SubmenuItem action={action} submenu={action.submenu} />
  const Icon = action.icon
  const className = cn(ITEM_CLASS, action.danger && 'text-destructive-text data-highlighted:bg-destructive/10')
  const content = (
    <>
      {action.lead ?? (Icon && <Icon className={cn('size-4', !action.danger && 'text-muted-foreground')} strokeWidth={1.75} aria-hidden="true" />)}
      <span className="flex-1">{action.label}</span>
      {action.badge && <span className="rounded-full bg-muted px-1.5 py-px text-2xs font-medium text-muted-foreground">{action.badge}</span>}
      {action.current !== undefined && (
        <span className="grid size-4 place-items-center text-primary">
          <MenuPrimitive.RadioItemIndicator>
            <Check className="size-4" strokeWidth={2} aria-hidden="true" />
          </MenuPrimitive.RadioItemIndicator>
        </span>
      )}
      {action.shortcut && <kbd className="ml-4 font-sans text-xs text-muted-foreground">{formatShortcut(action.shortcut)}</kbd>}
    </>
  )
  if (action.href) {
    return (
      <MenuPrimitive.LinkItem
        href={action.href}
        {...(action.sameTab ? {} : NEW_TAB)}
        onClick={action.onClick}
        className={className}
      >
        {content}
      </MenuPrimitive.LinkItem>
    )
  }
  if (action.current !== undefined) {
    return (
      <MenuPrimitive.RadioItem value={action.label} closeOnClick disabled={action.disabled} onClick={action.onClick} className={className}>
        {content}
      </MenuPrimitive.RadioItem>
    )
  }
  return (
    <MenuPrimitive.Item disabled={action.disabled} onClick={action.onClick} className={className}>
      {content}
    </MenuPrimitive.Item>
  )
}

function SubmenuItem({ action, submenu }: { action: MenuAction; submenu: MenuAction[] }) {
  const Icon = action.icon
  const drill = use(DrillContext)
  if (drill) {
    return (
      <MenuPrimitive.Item disabled={action.disabled} closeOnClick={false} onClick={() => drill(action)} className={ITEM_CLASS}>
        {action.lead ?? (Icon && <Icon className="size-4 text-muted-foreground" strokeWidth={1.75} aria-hidden="true" />)}
        <span className="flex-1">{action.label}</span>
        {action.detail && <span className="ml-4 text-xs text-muted-foreground">{action.detail}</span>}
        <ChevronRight className="ml-4 size-3.5 text-muted-foreground" aria-hidden="true" />
      </MenuPrimitive.Item>
    )
  }
  return (
    <MenuPrimitive.SubmenuRoot>
      <MenuPrimitive.SubmenuTrigger disabled={action.disabled} className={cn(ITEM_CLASS, 'data-popup-open:bg-accent')}>
        {action.lead ?? (Icon && <Icon className="size-4 text-muted-foreground" strokeWidth={1.75} aria-hidden="true" />)}
        <span className="flex-1">{action.label}</span>
        {action.detail && <span className="ml-4 text-xs text-muted-foreground">{action.detail}</span>}
        <ChevronRight className="ml-4 size-3.5 text-muted-foreground" aria-hidden="true" />
      </MenuPrimitive.SubmenuTrigger>
      <MenuPrimitive.Portal>
        <MenuPrimitive.Positioner sideOffset={-4} alignOffset={-5} className="z-50 outline-none">
          <MenuPrimitive.Popup className={POPUP_CLASS}>
            <SubmenuRows submenu={submenu} />
          </MenuPrimitive.Popup>
        </MenuPrimitive.Positioner>
      </MenuPrimitive.Portal>
    </MenuPrimitive.SubmenuRoot>
  )
}

function ListRows({ actions }: { actions: MenuAction[] }) {
  const rows = actions.map((item) => <MenuItem key={item.label} action={item} />)
  if (!actions.some((item) => item.current !== undefined)) return <>{rows}</>
  return <MenuPrimitive.RadioGroup value={actions.find((item) => item.current)?.label ?? ''}>{rows}</MenuPrimitive.RadioGroup>
}

function SubmenuRows({ submenu }: { submenu: MenuAction[] }) {
  return <ListRows actions={submenu} />
}

function IconItem({ action, tile }: { action: MenuAction; tile?: boolean }) {
  const Icon = action.icon
  const className = cn(
    'grid cursor-default place-items-center rounded-sm text-muted-foreground outline-none data-disabled:opacity-50 data-highlighted:bg-accent data-highlighted:text-foreground',
    'data-checked:border-primary/25 data-checked:bg-primary-subtle data-checked:text-primary-subtle-foreground',
    tile ? 'size-10 border' : 'tap-area size-7',
  )
  const icon = Icon && <Icon className={tile ? 'size-5' : 'size-4'} strokeWidth={1.75} aria-hidden="true" />
  if (action.checked !== undefined) {
    return (
      <MenuPrimitive.CheckboxItem aria-label={action.label} title={action.label} disabled={action.disabled} checked={action.checked} onCheckedChange={() => action.onClick?.()} className={className}>
        {icon}
      </MenuPrimitive.CheckboxItem>
    )
  }
  return (
    <MenuPrimitive.Item aria-label={action.label} aria-description={action.disabled ? action.disabledReason : undefined} title={(action.disabled && action.disabledReason) || action.label} disabled={action.disabled} onClick={action.onClick} className={className}>
      {icon}
    </MenuPrimitive.Item>
  )
}
