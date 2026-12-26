import { expect, test } from 'vitest'
import { importCollections, type LegacyCollection } from '../../scripts/import-v1.ts'
import { getCollection, listAlbums, setOrder, updateAlbum } from '../../server/utils/catalog.ts'
import { testImage, testStore } from './helpers'

const photo = (path: string) => ({ name: path, path, url: `https://example.test/${path}` })
const paths = (report: { missing: { path: string }[] }) => report.missing.map(({ path }) => path)

const legacy: LegacyCollection[] = [
  { id: 'homepage', album: null, photos: [photo('a.jpg')] },
  { id: 'gallery', album: null, photos: [] },
  {
    id: 'album1610308336505',
    album: { title: 'Hồ Tây', description: 'Lake' },
    photos: [photo('b.jpg'), photo('a.jpg')],
  },
  { id: 'album2', album: { title: 'Gone', description: '' }, photos: [photo('gone.jpg')] },
]

test('imports what is available, then fills the gaps on a second run', async () => {
  const { db, bindings } = await testStore()
  const bytes = await testImage()
  const available = new Set(['a.jpg'])
  const load = async ({ path }: { path: string }) => (available.has(path) ? bytes : null)

  const first = await importCollections(bindings, legacy, load)
  expect(first.imported).toBe(1)
  expect(paths(first).toSorted()).toEqual(['b.jpg', 'gone.jpg'])
  expect(await listAlbums(db)).toMatchObject([
    { id: 'album1610308336505', slug: 'ho-tay', photoCount: 1 },
    { title: 'Gone', photoCount: 0 },
  ])

  await updateAlbum(db, 'album1610308336505', { title: 'West Lake' })
  available.add('b.jpg')
  const second = await importCollections(bindings, legacy, load)
  expect(second.imported).toBe(1)
  expect(paths(second)).toEqual(['gone.jpg'])
  const album = (await getCollection(db, 'album1610308336505'))!
  expect(album).toMatchObject({ title: 'West Lake', description: 'Lake' })
  expect(album.photos.map((item) => item.name)).toEqual(['b.jpg', 'a.jpg'])
  expect((await getCollection(db, 'homepage'))!.photos[0]!.id).toBe(album.photos[1]!.id)
})

test('a repeated import keeps the order the owner chose', async () => {
  const { db, bindings } = await testStore()
  const bytes = await testImage()
  const album = {
    id: 'album1',
    album: { title: 'A', description: '' },
    photos: ['a', 'b', 'c'].map(photo),
  }
  let missing = 'c'
  const load = async ({ path }: { path: string }) => (path === missing ? null : bytes)
  await importCollections(bindings, [album], load)
  await setOrder(db, 'album1', [(await getCollection(db, 'album1'))!.photos[1]!.id])
  missing = ''
  await importCollections(bindings, [album], load)
  expect((await getCollection(db, 'album1'))!.photos.map((item) => item.name)).toEqual([
    'b',
    'a',
    'c',
  ])
})
