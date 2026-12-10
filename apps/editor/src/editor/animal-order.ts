const SPECIES: readonly (readonly string[])[] = [
  ['mouse'],
  ['rat'],
  ['zebrafish'],
  ['fruit-fly'],
  ['c-elegans'],
  ['xenopus'],
  ['rabbit'],
  ['chick', 'chicken', 'hen'],
  ['macaque'],
  ['pig'],
  ['guinea-pig'],
  ['hamster'],
  ['mosquito'],
  ['axolotl'],
  ['planarian'],
]

const VIEWS: readonly string[] = [
  '', // an animal with a single default picture (a worm, "c-elegans-simple")
  'side',
  'front',
  'top',
  'three-quarter',
  'sitting',
  'ventral',
  'female',
  'male',
  'nude-side',
  'implant-side',
  'implant-top',
  'injection',
  'scruffed',
  'restrainer',
  'restraint',
  'swimming',
  'tumor-top',
  'dissection',
  'biting',
  'pup',
  'egg',
  'egg-window',
  'oocyte',
  '8cell',
  'tailbud-early',
  'tailbud-late',
  'embryo',
  'l1',
  'larva',
  'larva-top',
  'tadpole',
  'pupa',
  'dauer',
]

const COATS: readonly string[] = ['', 'agouti-gray', 'agouti-golden', 'brown', 'black', 'gray', 'white', 'hooded']

const PENCIL = /-pencil-(graphite|shaded|scribble)$/
const LEVEL = /(^|-)(simple|detailed)$/

type Parts = { species: number; view: string; coat: string; detailed: boolean }

export function animalParts(id: string): Parts {
  let rest = id.replace(/^animals\//, '').replace(PENCIL, '')
  const index = SPECIES.findIndex((names) => names.some((name) => rest.startsWith(`${name}-`)))
  const prefix = SPECIES[index]?.find((name) => rest.startsWith(`${name}-`))
  rest = prefix ? rest.slice(prefix.length + 1) : rest
  const detailed = LEVEL.exec(rest)?.[2] === 'detailed'
  rest = rest.replace(LEVEL, '')
  const coat = COATS.find((name) => name !== '' && (rest === name || rest.endsWith(`-${name}`))) ?? ''
  const view = coat ? rest.slice(0, rest.length - coat.length).replace(/-$/, '') : rest
  return { species: index === -1 ? SPECIES.length : index, view, coat, detailed }
}

const rank = (list: readonly string[], value: string) => {
  const at = list.indexOf(value)
  return at === -1 ? list.length : at
}

export function compareAnimals(a: { id: string }, b: { id: string }): number {
  const x = animalParts(a.id)
  const y = animalParts(b.id)
  return (
    x.species - y.species ||
    rank(VIEWS, x.view) - rank(VIEWS, y.view) ||
    x.view.localeCompare(y.view) ||
    rank(COATS, x.coat) - rank(COATS, y.coat) ||
    x.coat.localeCompare(y.coat) ||
    Number(x.detailed) - Number(y.detailed) ||
    a.id.localeCompare(b.id)
  )
}

function coatKey(id: string): string | undefined {
  if (!id.startsWith('animals/')) return undefined
  const { species, view, coat, detailed } = animalParts(id)
  return coat === '' || species === SPECIES.length ? undefined : `${species}|${view}|${detailed}`
}

const pencilOf = (id: string) => PENCIL.exec(id)?.[0] ?? ''

export function coatVersions(iconId: string, ids: readonly string[]): { id: string; coat: string; current: boolean }[] | undefined {
  const key = coatKey(iconId)
  if (!key) return undefined
  const pencil = pencilOf(iconId)
  const found = ids
    .filter((id) => pencilOf(id) === pencil && coatKey(id) === key)
    .map((id) => ({ id, coat: animalParts(id).coat, current: id === iconId }))
    .sort((a, b) => rank(COATS, a.coat) - rank(COATS, b.coat) || a.coat.localeCompare(b.coat))
  return found.length >= 2 ? found : undefined
}

const COAT_LABELS: Record<string, string> = {
  'agouti-gray': 'Gray-brown',
  'agouti-golden': 'Golden agouti',
  brown: 'Brown',
  black: 'Black',
  gray: 'Gray',
  white: 'White',
  hooded: 'Hooded',
}

export function coatLabel(coat: string): string {
  return COAT_LABELS[coat] ?? coat.charAt(0).toUpperCase() + coat.slice(1).replace(/-/g, ' ')
}

export function coatGroups(ids: readonly string[]): string[][] {
  const groups = new Map<string, string[]>()
  for (const id of ids) {
    const key = PENCIL.test(id) ? undefined : coatKey(id)
    if (key) groups.set(key, [...(groups.get(key) ?? []), id])
  }
  return [...groups.values()].filter((group) => group.length >= 2).map((group) => group.map((id) => ({ id })).sort(compareAnimals).map((icon) => icon.id))
}

export function orderIcons<T extends { id: string; name: string; category: string }>(icons: readonly T[]): T[] {
  const byName = [...icons].sort((a, b) => a.name.localeCompare(b.name))
  const animals = byName.filter((icon) => icon.category === 'animals').sort(compareAnimals)
  const sorted = animals.values()
  return byName.map((icon) => (icon.category === 'animals' ? (sorted.next().value ?? icon) : icon))
}
