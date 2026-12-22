import { expect, test } from 'vitest'
import type { ImportReportDto } from '../../shared/types/api'
import { getCollection, listAlbums, setOrder, updateAlbum } from '../../server/utils/catalog'
import { importCollections, type LegacyCollection } from '../../server/utils/importV1'
import { testImage, testStore } from './helpers'

const photo = (path: string) => ({ name: path, path, url: `https://example.test/${path}` })
const newReport = (): ImportReportDto => ({
  state: 'running',
  total: 0,
  done: 0,
  imported: 0,
  missing: [],
})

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
  const { db, paths } = await testStore()
  const bytes = await testImage().toBuffer()
  const available = new Set(['a.jpg'])
  const load = async ({ path }: { path: string }) => (available.has(path) ? bytes : null)

  const first = newReport()
  await importCollections(db, paths, legacy, load, first)
  expect(first).toMatchObject({ total: 4, done: 4, imported: 1, missing: ['b.jpg', 'gone.jpg'] })
  expect(listAlbums(db)).toMatchObject([
    { title: 'Gone', photoCount: 0 },
    { id: 'album1610308336505', photoCount: 1 },
  ])

  updateAlbum(db, 'album1610308336505', { title: 'West Lake' })
  available.add('b.jpg')
  const second = newReport()
  await importCollections(db, paths, legacy, load, second)
  expect(second).toMatchObject({ imported: 1, missing: ['gone.jpg'] })
  const album = getCollection(db, 'album1610308336505')!
  expect(album).toMatchObject({ title: 'West Lake', description: 'Lake' })
  expect(album.photos.map((item) => item.name)).toEqual(['b.jpg', 'a.jpg'])
  expect(getCollection(db, 'homepage')!.photos[0]!.id).toBe(album.photos[1]!.id)
})

test('a repeated import keeps the order the owner chose', async () => {
  const { db, paths } = await testStore()
  const bytes = await testImage().toBuffer()
  const album = {
    id: 'album1',
    album: { title: 'A', description: '' },
    photos: ['a', 'b', 'c'].map(photo),
  }
  let missing = 'c'
  const load = async ({ path }: { path: string }) => (path === missing ? null : bytes)
  await importCollections(db, paths, [album], load, newReport())
  setOrder(db, 'album1', [getCollection(db, 'album1')!.photos[1]!.id])
  missing = ''
  await importCollections(db, paths, [album], load, newReport())
  expect(getCollection(db, 'album1')!.photos.map((item) => item.name)).toEqual(['b', 'a', 'c'])
})
