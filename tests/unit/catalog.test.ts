import { expect, test } from 'vitest'
import {
  addNewPhoto,
  addPhotos,
  createAlbum,
  deleteAlbums,
  deletePhotos,
  getCollection,
  getPhotoInfo,
  getStats,
  listAlbums,
  listFavourites,
  removePhotos,
  setLike,
  setOrder,
  updateAlbum,
} from '../../server/utils/catalog.ts'
import type { Db } from '../../server/utils/db'
import { testStore } from './helpers'

async function seed(db: Db, ids: string[], collectionId: string) {
  for (const id of ids) {
    await addNewPhoto(db, collectionId, { id, name: `${id}.jpg`, width: 3, height: 2 })
  }
}

const photoIds = async (db: Db, id: string) =>
  (await getCollection(db, id))?.photos.map((photo) => photo.id)

test('each visitor counts once and only sees their own like', async () => {
  const { db } = await testStore()
  await seed(db, ['a'], 'gallery')
  await setLike(db, 'a', 'anna', true)
  expect(await setLike(db, 'a', 'anna', true)).toEqual({ likes: 1, liked: true })
  expect(await setLike(db, 'a', 'ben', true)).toEqual({ likes: 2, liked: true })
  expect((await getCollection(db, 'gallery', 'anna'))?.photos[0]).toMatchObject({
    likes: 2,
    liked: true,
  })
  expect((await getCollection(db, 'gallery'))?.photos[0]).toMatchObject({ likes: 2, liked: false })
  expect(await setLike(db, 'a', 'anna', false)).toEqual({ likes: 1, liked: false })
  expect(await setLike(db, 'a', 'anna', false)).toEqual({ likes: 1, liked: false })
  expect(await setLike(db, 'missing', 'anna', true)).toBeNull()
})

test('a photo is only deleted once nothing uses it', async () => {
  const { db } = await testStore()
  const album = await createAlbum(db, 'Hanoi')
  await seed(db, ['shared', 'only'], album.id)
  await addPhotos(db, 'gallery', ['shared'])
  await setLike(db, 'only', 'anna', true)
  expect(await deleteAlbums(db, [album.id])).toEqual(['only'])
  expect(await getCollection(db, album.id)).toBeNull()
  expect(await photoIds(db, 'gallery')).toEqual(['shared'])
  expect(await removePhotos(db, 'gallery', ['shared'])).toEqual(['shared'])
})

test('removing a photo that is not in the collection never deletes it', async () => {
  const { db } = await testStore()
  await seed(db, ['elsewhere'], 'homepage')
  expect(await removePhotos(db, 'gallery', ['elsewhere'])).toEqual([])
  expect(await photoIds(db, 'homepage')).toEqual(['elsewhere'])
})

test('the homepage and gallery cannot be deleted or renamed', async () => {
  const { db } = await testStore()
  await seed(db, ['a'], 'homepage')
  expect(await deleteAlbums(db, ['homepage', 'gallery'])).toEqual([])
  expect(await updateAlbum(db, 'homepage', { title: 'x' })).toBe(false)
  expect(await photoIds(db, 'homepage')).toEqual(['a'])
})

test('reordering changes the cover and tolerates an outdated list', async () => {
  const { db } = await testStore()
  const album = await createAlbum(db, 'Hanoi')
  await seed(db, ['a', 'b', 'c', 'd'], album.id)
  await setOrder(db, album.id, ['b', 'd', 'gone', 'b'])
  expect(await photoIds(db, album.id)).toEqual(['b', 'd', 'a', 'c'])
  expect(await listAlbums(db)).toEqual([
    { id: album.id, title: 'Hanoi', photoCount: 4, coverId: 'b' },
  ])
})

test('adding a photo twice or an unknown photo changes nothing', async () => {
  const { db } = await testStore()
  await seed(db, ['a', 'b'], 'gallery')
  await addPhotos(db, 'gallery', ['a', 'nope'])
  expect(await photoIds(db, 'gallery')).toEqual(['a', 'b'])
})

test('favourites and statistics follow the likes', async () => {
  const { db } = await testStore()
  await seed(db, ['a', 'b', 'c'], 'gallery')
  await setLike(db, 'a', 'anna', true)
  await setLike(db, 'c', 'anna', true)
  await setLike(db, 'c', 'ben', true)
  expect(await listFavourites(db, 'ben')).toMatchObject([
    { id: 'c', likes: 2, liked: true },
    { id: 'a', likes: 1, liked: false },
  ])
  expect(await getStats(db)).toMatchObject({ photos: 3, albums: 0, likes: 3, likesThisWeek: 3 })
  expect((await getStats(db, Date.now() + 8 * 24 * 60 * 60 * 1000)).likesThisWeek).toBe(0)
})

test('deleting a photo removes it from every collection', async () => {
  const { db } = await testStore()
  const album = await createAlbum(db, 'Hanoi')
  await seed(db, ['a', 'b'], album.id)
  await addPhotos(db, 'gallery', ['a'])
  const info = await getPhotoInfo(db, 'a')
  expect(info?.usedIn.map((item) => item.id).sort()).toEqual([album.id, 'gallery'].sort())
  expect(await deletePhotos(db, ['a', 'nope'])).toEqual(['a'])
  expect(await photoIds(db, album.id)).toEqual(['b'])
  expect(await photoIds(db, 'gallery')).toEqual([])
})

test('a selection larger than the parameter limit of D1 works', async () => {
  const { db } = await testStore()
  const ids = Array.from({ length: 150 }, (_, i) => `p${i}`)
  const album = await createAlbum(db, 'Large')
  await seed(db, ids, album.id)
  await addPhotos(db, 'gallery', ids)
  await setOrder(db, 'gallery', ids.toReversed())
  expect(await photoIds(db, 'gallery')).toEqual(ids.toReversed())
  expect(await removePhotos(db, 'gallery', ids)).toEqual([])
  expect((await deleteAlbums(db, [album.id])).toSorted()).toEqual(ids.toSorted())
})
