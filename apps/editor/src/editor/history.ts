export class HistoryBudget {
  private readonly histories = new Set<WeakRef<History>>()
  readonly maxChars: number

  constructor(maxChars: number) {
    this.maxChars = maxChars
  }

  add(history: History): void {
    this.histories.add(new WeakRef(history))
  }

  fit(): void {
    const live: History[] = []
    for (const ref of this.histories) {
      const history = ref.deref()
      if (history) live.push(history)
      else this.histories.delete(ref)
    }
    let total = live.reduce((sum, history) => sum + history.size, 0)
    while (total > this.maxChars) {
      const biggest = live.filter((history) => history.canForget).sort((a, b) => b.size - a.size)[0]
      if (!biggest) break
      total -= biggest.forgetOldest()
    }
  }
}

const MAX_HISTORY_CHARACTERS = 120_000_000
export const sharedHistoryBudget = new HistoryBudget(MAX_HISTORY_CHARACTERS)

export type PageDims = { width: number; height: number }

export type PageStep = { from: PageDims; to: PageDims }

let changes = 0
export const nextChange = (): number => ++changes

export class History {
  private states: string[]
  private resizes: (PageStep | undefined)[] = [undefined]
  private made: number[] = [0]
  private undone: number[] = []
  private index = 0
  size: number
  private readonly budget: HistoryBudget
  private lastKey: string | undefined
  private lastTime = 0
  private readonly limit: number
  private readonly mergeWindowMs: number

  constructor(initial: string, limit = 200, mergeWindowMs = 800, budget = sharedHistoryBudget) {
    this.states = [initial]
    this.size = initial.length
    this.limit = limit
    this.mergeWindowMs = mergeWindowMs
    this.budget = budget
    budget.add(this)
  }

  get canForget(): boolean {
    return this.index > 1
  }

  forgetOldest(): number {
    const dropped = this.states.shift()?.length ?? 0
    this.resizes.shift()
    this.made.shift()
    this.index--
    this.size -= dropped
    return dropped
  }

  get current(): string {
    return this.states.at(this.index) ?? ''
  }

  get canUndo(): boolean {
    return this.index > 0
  }

  get canRedo(): boolean {
    return this.index < this.states.length - 1
  }

  get undoResize(): PageStep | undefined {
    return this.canUndo ? this.resizes[this.index] : undefined
  }

  get redoResize(): PageStep | undefined {
    return this.resizes[this.index + 1]
  }

  sizedStates(): { state: string; page: PageDims }[] {
    const found: { state: string; page: PageDims }[] = []
    for (let i = this.index; i > 0; i--) {
      const resize = this.resizes[i]
      if (!resize) break
      found.unshift({ state: this.states[i] ?? '', page: resize.to })
      if (!this.resizes[i - 1] || i === 1) found.unshift({ state: this.states[i - 1] ?? '', page: resize.from })
    }
    return found
  }

  pushResize(state: string, resize: PageStep): void {
    this.add(state, resize)
    this.lastKey = undefined
    this.budget.fit()
  }

  private add(state: string, resize?: PageStep): void {
    for (const dropped of this.states.splice(this.index + 1)) this.size -= dropped.length
    this.resizes.splice(this.index + 1)
    this.made.splice(this.index + 1)
    this.undone = []
    this.states.push(state)
    this.resizes.push(resize)
    this.made.push(nextChange())
    this.size += state.length
    this.index++
    if (this.states.length > this.limit) this.forgetOldest()
  }

  get undoAt(): number {
    return this.canUndo ? (this.made[this.index] ?? 0) : 0
  }

  get redoAt(): number {
    return this.canRedo ? (this.undone.at(-1) ?? 0) : 0
  }

  push(state: string, mergeKey?: string, now = Date.now()): void {
    if (state === this.current) return
    const merge =
      mergeKey !== undefined && mergeKey === this.lastKey && now - this.lastTime < this.mergeWindowMs && this.index > 0 && !this.canRedo
    if (merge) {
      this.size += state.length - this.current.length
      this.states[this.index] = state
      this.made[this.index] = nextChange()
    } else {
      this.add(state)
    }
    this.lastKey = mergeKey
    this.lastTime = now
    this.budget.fit()
  }

  amend(state: string): void {
    if (state === this.current) return
    for (const dropped of this.states.splice(this.index + 1)) this.size -= dropped.length
    this.resizes.splice(this.index + 1)
    this.made.splice(this.index + 1)
    this.undone = []
    this.size += state.length - this.current.length
    this.states[this.index] = state
    this.lastKey = undefined
    this.budget.fit()
  }

  undo(): string | undefined {
    if (!this.canUndo) return undefined
    this.index--
    this.undone.push(nextChange())
    this.lastKey = undefined
    return this.current
  }

  redo(): string | undefined {
    if (!this.canRedo) return undefined
    this.index++
    this.undone.pop()
    this.lastKey = undefined
    this.budget.fit()
    return this.current
  }
}
