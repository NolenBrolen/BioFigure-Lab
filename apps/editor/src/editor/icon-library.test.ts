import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

import { COLLECTION_COVERS } from '../screen/LibraryPanel'
import { coatGroups, coatVersions, orderIcons } from './animal-order'
import { shownCategory, shownName, type IconTexts } from './icon-texts'
import { allLibraryIcons, browseIcons, cachedIconSvg, iconById, inStyle, isDarkLineArt, keepsColor, letterVersions, libraryIcons, listedIcons, loadIconSvg, iconMainColor, shortIconName, signVersions, styleVersion, mainColor, needsLightBacking, modeColor, placementSize, recolorPart, tintColor, type LibraryIcon } from './icon-library'

const icon = (name: string, category: string, keywords: string[] = []): LibraryIcon => ({
  id: name,
  name,
  category,
  keywords,
})

// The icon library is a separate download (`npm run icons`). Tests that check the
// installed library's own files run only when it is there.
const installed = libraryIcons.length > 0

// Tests that look at many SVG files read them straight from disk. loadIconSvg
// would send each one through Vite's module pipeline, which all test files
// share, so a couple of thousand of them can run past the time limit while the
// whole check is running.
const iconsFolder = join(import.meta.dirname, '../../../../icons')
const svgFile = (id: string) => readFileSync(join(iconsFolder, `${id}.svg`), 'utf8')

const icons = [
  icon('Macrophage', 'cells', ['immune cell', 'phagocyte']),
  icon('Red blood cell', 'cells', ['erythrocyte']),
  icon('Virus', 'microbes', ['pathogen']),
]

describe('icon library', () => {
  // Reads every SVG file (over two thousand), so it gets more time than usual.
  it.runIf(installed)('loads each icon once with its metadata', { timeout: 30_000 }, async () => {
    expect(libraryIcons.length).toBeGreaterThan(0)
    expect(new Set(allLibraryIcons.map(({ id }) => id)).size).toBe(allLibraryIcons.length)
    for (const { id, name } of allLibraryIcons) {
      expect(name, id).not.toBe('')
      expect(svgFile(id), id).toContain('viewBox="0 0 128 128"')
    }
    // The app's own loader gives that same file, and keeps it.
    const first = allLibraryIcons[0]?.id ?? ''
    expect(await loadIconSvg(first)).toBe(svgFile(first))
    expect(cachedIconSvg(first)).toBe(svgFile(first))
  })

  it('finds icons by name, keyword or category, grouped by category', () => {
    expect(browseIcons(icons, '').map((group) => group.category)).toEqual(['cells', 'microbes'])
    expect(browseIcons(icons, 'phago')[0]?.icons.map((i) => i.name)).toEqual(['Macrophage'])
    expect(browseIcons(icons, 'microbes')[0]?.icons.map((i) => i.name)).toEqual(['Virus'])
    expect(browseIcons(icons, 'nothing like this')).toEqual([])
  })

  it('lists each drawing once: no pencil, letters or no-signs twins', () => {
    const ids = [
      'small-molecules/caffeine-skeletal',
      'small-molecules/caffeine-skeletal-letters',
      'small-molecules/caffeine-skeletal-pencil-shaded',
      'membranes/ion-channel-cation-textbook',
      'membranes/ion-channel-cation-unsigned-textbook',
      // Without a twin to switch from, an icon stays listed.
      'other/lone-letters',
    ]
    expect(listedIcons(ids.map((id) => icon(id, 'any'))).map((each) => each.id)).toEqual(['small-molecules/caffeine-skeletal', 'membranes/ion-channel-cation-textbook', 'other/lone-letters'])
  })

  it.runIf(installed)('finds a molecule by the full words its short name leaves out', () => {
    const found = (query: string) => browseIcons(libraryIcons, query).flatMap((group) => group.icons.map((each) => each.name))
    expect(found('acetylcholine')).toEqual(['flat', 'plain', 'rings', 'shaded', 'skeletal'].map((drawing) => `Acetylcholine · ${drawing}`))
    expect(found('acetylcholine ball-and-stick')).toEqual(['Acetylcholine · flat', 'Acetylcholine · shaded'])
    expect(found('acetylcholine skeletal')).toEqual(['Acetylcholine · plain', 'Acetylcholine · skeletal'])
    expect(found('acetylcholine filled rings')).toEqual(['Acetylcholine · rings'])
  })

  it('recolors filled and outlined parts but leaves empty fills empty', () => {
    expect(recolorPart({ fill: '#334155' }, '#ff0000')).toEqual({ fill: '#ff0000' })
    expect(recolorPart({ fill: 'none', stroke: '#334155' }, '#ff0000')).toEqual({ stroke: '#ff0000' })
    expect(recolorPart({ fill: '', stroke: null }, '#ff0000')).toEqual({})
  })
})

describe('icon color', () => {
  it('is the middle shade, so a few light details do not decide it', () => {
    expect(mainColor(['#111111', '#222222', '#333333', '#ffc0cb'])).toBe('#222222')
    expect(mainColor(['#334155'])).toBe('#334155')
    expect(mainColor(['url(#g)'])).toBeUndefined()
  })

  it('tints every shade of a multi-tone icon, keeping it lighter or darker than the main color', () => {
    const from = '#222222'
    // The main color becomes exactly the new color.
    expect(tintColor(from, from, '#ff0000')).toBe('#ff0000')
    // Darker and lighter shades stay darker and lighter, in the new hue, and in range.
    const lightness = (hex: string) => parseInt(hex.slice(1, 3), 16) + parseInt(hex.slice(3, 5), 16) + parseInt(hex.slice(5, 7), 16)
    const darker = tintColor('#111111', from, '#ff0000')
    const lighter = tintColor('#ffc0cb', from, '#ff0000')
    expect(lightness(darker)).toBeLessThan(lightness('#ff0000'))
    expect(lightness(lighter)).toBeGreaterThan(lightness('#ff0000'))
    expect(lighter.slice(1, 3)).toBe('ff')
    // See-through colors stay see-through; colors it can't read are kept.
    expect(tintColor('rgba(34, 34, 34, 0.5)', from, '#ff0000')).toBe('rgba(255, 0, 0, 0.5)')
    expect(tintColor('url(#g)', from, '#ff0000')).toBe('url(#g)')
  })

  it('recolors a part by tinting when the main color is known', () => {
    expect(recolorPart({ fill: '#222222', stroke: 'none' }, '#0000ff', '#222222')).toEqual({ fill: '#0000ff' })
  })
})

describe('color modes', () => {
  it('grayscale keeps how bright each color is', () => {
    expect(modeColor('#ff0000', 'rgb')).toBe('#ff0000')
    expect(modeColor('#ffffff', 'gray')).toBe('#ffffff')
    // Green looks brighter than blue, so it turns a lighter gray.
    expect(modeColor('#00ff00', 'gray') > modeColor('#0000ff', 'gray')).toBe(true)
    expect(modeColor('rgba(255, 0, 0, 0.5)', 'gray')).toMatch(/^rgba\(\d+, \d+, \d+, 0\.5\)$/)
    expect(modeColor('url(#g)', 'gray')).toBe('url(#g)')
  })
})

describe('dark mode previews', () => {
  it('flips dark one-color line icons but leaves light and multi-tone icons alone', () => {
    expect(isDarkLineArt('<svg><circle fill="none" stroke="#334155"/><circle fill="#334155"/></svg>')).toBe(true)
    expect(isDarkLineArt('<svg><path fill="none" stroke="#8fc6cc"/></svg>')).toBe(false)
    expect(isDarkLineArt('<svg><circle fill="#C9C3E6"/><circle fill="#6c528f"/></svg>')).toBe(false)
  })

  it.runIf(installed)('leaves every multi-level library icon in its own colors', () => {
    const leveled = libraryIcons.filter((icon) => /-(glyph|simple|detailed|structural)-/.test(icon.id))
    expect(leveled.length).toBeGreaterThan(0)
    expect(leveled.filter((icon) => isDarkLineArt(svgFile(icon.id))).map((icon) => icon.id)).toEqual([])
  })

  it('pairs each molecule with its version with letters, and nothing else', () => {
    const ids = ['small-molecules/caffeine-skeletal', 'small-molecules/caffeine-skeletal-letters', 'cells/t-cell-glyph-flat']
    const pair = { without: 'small-molecules/caffeine-skeletal', with: 'small-molecules/caffeine-skeletal-letters' }
    expect(letterVersions('small-molecules/caffeine-skeletal', ids)).toEqual({ letters: false, ...pair })
    expect(letterVersions('small-molecules/caffeine-skeletal-letters', ids)).toEqual({ letters: true, ...pair })
    expect(letterVersions('cells/t-cell-glyph-flat', ids)).toBeUndefined()
  })

  it.runIf(installed)('gives every molecule in the installed library both versions', () => {
    const molecules = libraryIcons.filter((icon) => icon.category === 'small molecules')
    expect(molecules.every((icon) => letterVersions(icon.id) !== undefined)).toBe(true)
  })

  it('pairs each ion channel with its version without charge signs, and nothing else', () => {
    const ids = ['membranes/ion-channel-cation-textbook', 'membranes/ion-channel-cation-unsigned-textbook', 'cells/t-cell-glyph-flat']
    const pair = { with: 'membranes/ion-channel-cation-textbook', without: 'membranes/ion-channel-cation-unsigned-textbook' }
    expect(signVersions('membranes/ion-channel-cation-textbook', ids)).toEqual({ signs: true, ...pair })
    expect(signVersions('membranes/ion-channel-cation-unsigned-textbook', ids)).toEqual({ signs: false, ...pair })
    expect(signVersions('cells/t-cell-glyph-flat', ids)).toBeUndefined()
    // A pencil version keeps its style suffix last.
    const pencilIds = ['membranes/ion-channel-anion-tube-pencil-shaded', 'membranes/ion-channel-anion-unsigned-tube-pencil-shaded']
    const pencilPair = { with: pencilIds[0], without: pencilIds[1] }
    expect(signVersions(pencilIds[0] ?? '', pencilIds)).toEqual({ signs: true, ...pencilPair })
    expect(signVersions(pencilIds[1] ?? '', pencilIds)).toEqual({ signs: false, ...pencilPair })
  })

  it.runIf(installed)('gives every ion channel in the installed library both versions', () => {
    const channels = libraryIcons.filter((icon) => icon.id.startsWith('membranes/ion-channel-'))
    expect(channels.length).toBeGreaterThan(0)
    expect(channels.every((icon) => signVersions(icon.id) !== undefined)).toBe(true)
    expect(signVersions('membranes/ion-channel-cation-textbook')?.without).toBe('membranes/ion-channel-cation-unsigned-textbook')
    expect(signVersions('small-molecules/caffeine-skeletal')).toBeUndefined()
  })

  it.runIf(installed)('puts chemistry structures on a white backing instead of flipping them', () => {
    const molecules = libraryIcons.filter((icon) => icon.category === 'small molecules')
    expect(molecules.length).toBeGreaterThan(0)
    expect(molecules.every(needsLightBacking)).toBe(true)
    expect(molecules.filter((icon) => isDarkLineArt(svgFile(icon.id))).map((icon) => icon.id)).toEqual([])
    expect(libraryIcons.filter((icon) => icon.category !== 'small molecules').some(needsLightBacking)).toBe(false)
  })
})

describe('pencil styles in the library', () => {
  const lib = (id: string): LibraryIcon => ({ id, name: id, category: 'cells', keywords: [] })
  const all = [
    lib('cells/t-cell-flat'),
    lib('cells/t-cell-outlined'),
    lib('cells/t-cell-shaded'),
    lib('cells/t-cell-flat-pencil-graphite'),
    lib('cells/another-cell'),
    lib('cells/another-cell-pencil-graphite'),
    lib('cells/virus'),
  ]
  const find = (id: string) => all.find((icon) => icon.id === id)
  const clean = all.filter((icon) => !icon.id.includes('-pencil-'))

  it('shows each icon in the picked style, once per pencil drawing, and keeps icons without one clean', () => {
    expect(inStyle(clean, 'clean', find).map((icon) => icon.id)).toEqual(clean.map((icon) => icon.id))
    // Flat, outlined and shaded share one pencil drawing; the virus has none.
    expect(inStyle(clean, 'graphite', find).map((icon) => icon.id)).toEqual(['cells/t-cell-flat-pencil-graphite', 'cells/another-cell-pencil-graphite', 'cells/virus'])
  })

  it.runIf(installed)('finds every version of a real library icon, and its letters twin in the same style', () => {
    expect(styleVersion('cells/t-cell-simple-outlined', 'shaded')).toBe('cells/t-cell-simple-flat-pencil-shaded')
    expect(styleVersion('cells/t-cell-simple-flat-pencil-shaded', 'clean')).toBe('cells/t-cell-simple-flat')
    expect(letterVersions('small-molecules/caffeine-skeletal-pencil-scribble')).toEqual({
      letters: false,
      without: 'small-molecules/caffeine-skeletal-pencil-scribble',
      with: 'small-molecules/caffeine-skeletal-letters-pencil-scribble',
    })
    // Every pencil icon belongs to a clean icon in the library.
    const ids = new Set(allLibraryIcons.map((icon) => icon.id))
    const orphans = allLibraryIcons.filter((icon) => icon.id.includes('-pencil-') && !ids.has(icon.id.replace(/-pencil-\w+$/, '')))
    expect(orphans.map((icon) => icon.id)).toEqual([])
  })

  it('keeps the paper of pencil drawings and the dark outline of Scribble when recoloring', () => {
    expect(keepsColor('#ffffff', 'cells/x-pencil-graphite')).toBe(true)
    expect(keepsColor('#262628', 'cells/x-pencil-scribble')).toBe(true)
    expect(keepsColor('rgb(38, 38, 40)', 'cells/x-pencil-scribble')).toBe(true)
    expect(keepsColor('#262628', 'cells/x-pencil-graphite')).toBe(false)
    expect(keepsColor('#ffffff', 'cells/x')).toBe(false)
  })
})

describe('placement size', () => {
  it('animals keep the reference size and other icons come in 20% smaller', () => {
    const animal = placementSize({ category: 'animals' })
    expect(placementSize({ category: 'cells' }) / animal).toBeCloseTo(0.8, 1)
    expect(placementSize({ category: 'lab-equipment' })).toBe(placementSize({ category: 'cells' }))
  })
})

describe('animal order (BIO-139)', () => {
  const animal = (id: string): LibraryIcon => ({ id: `animals/${id}`, name: id.split('-').reverse().join(' '), category: 'animals', keywords: [] })
  const order = (ids: string[]) => orderIcons([...ids].reverse().map(animal)).map((i) => i.id.replace('animals/', ''))

  it('lists animals by how common they are in research, and never mixes guinea pig into pig', () => {
    const ids = ['planarian-top', 'axolotl-top', 'hamster-side', 'guinea-pig-side', 'pig-side', 'macaque-front', 'hen-side', 'rabbit-side-white', 'xenopus-side-simple', 'c-elegans-simple', 'fruit-fly-side-simple', 'zebrafish-side', 'rat-side-white', 'mouse-top-white']
    expect(order(ids)).toEqual(['mouse-top-white', 'rat-side-white', 'zebrafish-side', 'fruit-fly-side-simple', 'c-elegans-simple', 'xenopus-side-simple', 'rabbit-side-white', 'hen-side', 'macaque-front', 'pig-side', 'guinea-pig-side', 'hamster-side', 'axolotl-top', 'planarian-top'])
  })

  it('puts the side view before the other views, and the base coat before the other coats of a view', () => {
    expect(order(['mouse-tumor-top-black', 'mouse-ventral-black', 'mouse-top-black', 'mouse-side-white', 'mouse-side-agouti-gray', 'mouse-side-brown', 'mouse-implant-side-black', 'mouse-sitting-black'])).toEqual(['mouse-side-agouti-gray', 'mouse-side-brown', 'mouse-side-white', 'mouse-top-black', 'mouse-sitting-black', 'mouse-ventral-black', 'mouse-implant-side-black', 'mouse-tumor-top-black'])
  })

  it('keeps simple before detailed and puts an unknown animal after the known ones', () => {
    expect(order(['zzz-top', 'fruit-fly-side-detailed', 'fruit-fly-side-simple', 'aardvark-top', 'planarian-top'])).toEqual(['fruit-fly-side-simple', 'fruit-fly-side-detailed', 'planarian-top', 'aardvark-top', 'zzz-top'])
  })

  it('leaves other collections in name order', () => {
    const other: LibraryIcon[] = [icon('Zeta', 'cells'), { ...animal('rat-side-white'), name: 'Rat' }, icon('Alpha', 'cells'), { ...animal('mouse-side-white'), name: 'Zmouse' }]
    // Other icons keep their name-order places; only the animals trade places among theirs.
    expect(orderIcons(other).map((i) => i.name)).toEqual(['Alpha', 'Zmouse', 'Zeta', 'Rat'])
  })

  it('lists an animal that comes in several coats once, and lets a search for another coat find that tile', () => {
    const coats = ['agouti-gray', 'black', 'white'].map((coat) => animal(`mouse-side-${coat}`))
    const other = [animal('mouse-top-agouti-gray'), animal('mouse-top-white'), animal('mouse-pup')]
    const listed = listedIcons([...coats, ...other, { ...animal('mouse-side-black-pencil-shaded') }])
    // Each view shows its first coat (gray-brown); a pup with no coats stays.
    expect(listed.map((i) => i.id)).toEqual(['animals/mouse-side-agouti-gray', 'animals/mouse-top-agouti-gray', 'animals/mouse-pup'])
    expect(browseIcons(listed, 'white').flatMap((group) => group.icons.map((i) => i.id))).toEqual(['animals/mouse-side-agouti-gray', 'animals/mouse-top-agouti-gray'])
    expect(coatGroups(coats.map((i) => i.id))).toEqual([['animals/mouse-side-agouti-gray', 'animals/mouse-side-black', 'animals/mouse-side-white']])
  })

  it('gives the coats of an animal in coat order, marks the current one and keeps its pencil style', () => {
    const ids = ['mouse-side-white', 'mouse-side-black', 'mouse-side-agouti-gray', 'mouse-side-white-pencil-shaded', 'mouse-side-black-pencil-shaded', 'mouse-top-white', 'mouse-pup'].map((id) => `animals/${id}`)
    expect(coatVersions('animals/mouse-side-black', ids)).toEqual([
      { id: 'animals/mouse-side-agouti-gray', coat: 'agouti-gray', current: false },
      { id: 'animals/mouse-side-black', coat: 'black', current: true },
      { id: 'animals/mouse-side-white', coat: 'white', current: false },
    ])
    expect(coatVersions('animals/mouse-side-white-pencil-shaded', ids)?.map((c) => c.id)).toEqual(['animals/mouse-side-black-pencil-shaded', 'animals/mouse-side-white-pencil-shaded'])
    expect(coatVersions('animals/mouse-top-white', ids)).toBeUndefined()
    expect(coatVersions('animals/mouse-pup', ids)).toBeUndefined()
  })

  it('lists the animals and plants collections first, then the others by name', () => {
    const found = browseIcons([icon('A', 'cells'), icon('B', 'plants'), icon('C', 'animals'), icon('D', 'antibodies')], '')
    expect(found.map((group) => group.category)).toEqual(['animals', 'plants', 'antibodies', 'cells'])
  })

  it.runIf(installed)('starts the real Animals collection with the gray-brown side-view mouse, keeps the black mouse as its cover and the plant out of it', () => {
    const animals = browseIcons(libraryIcons, '').find((group) => group.category === 'animals')?.icons ?? []
    expect(animals[0]?.id).toBe('animals/mouse-side-agouti-gray')
    expect(COLLECTION_COVERS.animals).toBe('animals/mouse-side-black')
    expect(animals.some((i) => i.id === 'animals/arabidopsis')).toBe(false)
    expect(iconById('animals/arabidopsis')?.category).toBe('plants')
    expect(placementSize({ category: 'plants' })).toBe(placementSize({ category: 'animals' }))
    expect(allLibraryIcons.map((i) => i.id)).toContain(COLLECTION_COVERS.animals)
    // Each real coat group is listed once.
    const listedIds = new Set(libraryIcons.map((i) => i.id))
    for (const group of coatGroups(allLibraryIcons.map((i) => i.id))) expect(group.filter((id) => listedIds.has(id)), group[0]).toHaveLength(1)
  })
})

describe('icon panel fixes (BIO-159)', () => {
  it('names a version like the listed icon, without its style, letters or signs', () => {
    expect(shortIconName('ATP · shaded, pencil graphite, with letters')).toBe('ATP · shaded')
    expect(shortIconName('Dendritic cell, detailed, shaded, pencil scribble')).toBe('Dendritic cell, detailed, shaded')
    expect(shortIconName('Ion channel, no signs, blue ions, beads')).toBe('Ion channel, blue ions, beads')
  })

  it('puts a collection named like the search first, then names that start with it, then the rest', () => {
    const icons = [icon('Xenopus 8-cell', 'animals'), icon('Macrophage', 'cells', ['phagocyte']), icon('T cell', 'cells'), icon('Benchtop pH meter', 'lab equipment'), icon('Phospholipid', 'membranes')]
    const found = (query: string) => browseIcons(icons, query).flatMap((group) => group.icons.map((each) => each.name))
    expect(found('ph')).toEqual(['Phospholipid', 'Benchtop pH meter', 'Macrophage'])
    expect(found('cell')).toEqual(['T cell', 'Macrophage', 'Xenopus 8-cell'])
  })

  it('gives a molecule the same main color with and without its letters', () => {
    const plain = ['#274f63', '#274f63', '#274f63', '#3c82a5', '#c8e2ef']
    const lettered = [...plain, '#ffffff', '#fff', '#274f63']
    expect(iconMainColor(plain, 'small-molecules/test')).toBe('#3c82a5')
    expect(iconMainColor(lettered, 'small-molecules/test-letters')).toBe('#3c82a5')
  })
})

describe('icon names in another language (BIO-190)', () => {
  const de: IconTexts = {
    categories: { cells: 'Zellen' },
    names: { Macrophage: 'Makrophage' },
    keywords: { 'immune cell': ['Immunzelle'] },
  }

  it('finds an icon by its German name, category or search words, and still by the English ones', () => {
    for (const query of ['makro', 'zellen', 'immunz', 'macro', 'phago']) {
      expect(browseIcons(icons, query, de)[0]?.icons.map((i) => i.name)).toContain('Macrophage')
    }
  })

  it('finds nothing by German words when no German texts are given', () => {
    expect(browseIcons(icons, 'makro')).toEqual([])
    expect(browseIcons(icons, 'immunz')).toEqual([])
  })

  it('shows the German name and category when there are any, the English ones otherwise', () => {
    expect(shownName(icons[0]!, de)).toBe('Makrophage')
    expect(shownName(icons[1]!, de)).toBe('Red blood cell')
    expect(shownName(icons[0]!)).toBe('Macrophage')
    expect(shownCategory('cells', de)).toBe('Zellen')
    expect(shownCategory('lab equipment', de)).toBe('Lab equipment')
  })

  it('puts a name that starts with the typed word first, in either language', () => {
    const found = browseIcons([icon('Cell, side', 'cells', ['makro']), icon('Macrophage', 'cells')], 'makro', de)[0]?.icons.map((i) => i.name)
    expect(found).toEqual(['Macrophage', 'Cell, side'])
  })
})
