export function MockSwatch({ color, label }: { color: string; label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className="size-4 shrink-0 rounded-sm ring-1 ring-border-strong ring-inset"
      style={{ backgroundColor: color }}
    />
  )
}
