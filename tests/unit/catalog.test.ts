import { expect, test } from 'vitest'
import {
  addPhotos,
  createAlbum,
  deleteAlbums,
  deletePhotos,
  getCollection,
  getPhotoInfo,
  getStats,
  insertPhoto,
  listAlbums,
  listFavourites,
  removePhotos,
  setLike,
  setOrder,
  updateAlbum,
} from '../../server/utils/catalog'
import type { Db } from '../../server/utils/db'
import { testStore } from './helpers'

function seed(db: Db, ids: string[], collectionId: string) {
  for (const id of ids) insertPhoto(db, { id, name: `${id}.jpg`, width: 3, height: 2 })
  addPhotos(db, collectionId, ids)
}

const photoIds = (db: Db, id: string) => getCollection(db, id)?.photos.map((photo) => photo.id)

test('each visitor counts once and only sees their own like', async () => {
  const { db } = await testStore()
  seed(db, ['a'], 'gallery')
  setLike(db, 'a', 'anna', true)
  expect(setLike(db, 'a', 'anna', true)).toEqual({ likes: 1, liked: true })
  expect(setLike(db, 'a', 'ben', true)).toEqual({ likes: 2, liked: true })
  expect(getCollection(db, 'gallery', 'anna')?.photos[0]).toMatchObject({ likes: 2, liked: true })
  expect(getCollection(db, 'gallery')?.photos[0]).toMatchObject({ likes: 2, liked: false })
  expect(setLike(db, 'a', 'anna', false)).toEqual({ likes: 1, liked: false })
  expect(setLike(db, 'a', 'anna', false)).toEqual({ likes: 1, liked: false })
  expect(setLike(db, 'missing', 'anna', true)).toBeNull()
})

test('a photo is only deleted once nothing uses it', async () => {
  const { db } = await testStore()
  const album = createAlbum(db, 'Hanoi')
  seed(db, ['shared', 'only'], album.id)
  addPhotos(db, 'gallery', ['shared'])
  setLike(db, 'only', 'anna', true)
  expect(deleteAlbums(db, [album.id])).toEqual(['only'])
  expect(getCollection(db, album.id)).toBeNull()
  expect(photoIds(db, 'gallery')).toEqual(['shared'])
  expect(removePhotos(db, 'gallery', ['shared'])).toEqual(['shared'])
})

test('removing a photo that is not in the collection never deletes it', async () => {
  const { db } = await testStore()
  insertPhoto(db, { id: 'loose', name: 'loose.jpg', width: 3, height: 2 })
  expect(removePhotos(db, 'gallery', ['loose'])).toEqual([])
})

test('the homepage and gallery cannot be deleted or renamed', async () => {
  const { db } = await testStore()
  seed(db, ['a'], 'homepage')
  expect(deleteAlbums(db, ['homepage', 'gallery'])).toEqual([])
  expect(updateAlbum(db, 'homepage', { title: 'x' })).toBe(false)
  expect(photoIds(db, 'homepage')).toEqual(['a'])
})

test('reordering changes the cover and tolerates an outdated list', async () => {
  const { db } = await testStore()
  const album = createAlbum(db, 'Hanoi')
  seed(db, ['a', 'b', 'c', 'd'], album.id)
  setOrder(db, album.id, ['b', 'd', 'gone', 'b'])
  expect(photoIds(db, album.id)).toEqual(['b', 'd', 'a', 'c'])
  expect(listAlbums(db)).toEqual([{ id: album.id, title: 'Hanoi', photoCount: 4, coverId: 'b' }])
})

test('adding a photo twice or an unknown photo changes nothing', async () => {
  const { db } = await testStore()
  seed(db, ['a', 'b'], 'gallery')
  addPhotos(db, 'gallery', ['a', 'nope'])
  expect(photoIds(db, 'gallery')).toEqual(['a', 'b'])
})

test('favourites and statistics follow the likes', async () => {
  const { db } = await testStore()
  seed(db, ['a', 'b', 'c'], 'gallery')
  setLike(db, 'a', 'anna', true)
  setLike(db, 'c', 'anna', true)
  setLike(db, 'c', 'ben', true)
  expect(listFavourites(db, 'ben')).toMatchObject([
    { id: 'c', likes: 2, liked: true },
    { id: 'a', likes: 1, liked: false },
  ])
  expect(getStats(db)).toMatchObject({ photos: 3, albums: 0, likes: 3, likesThisWeek: 3 })
  expect(getStats(db, Date.now() + 8 * 24 * 60 * 60 * 1000).likesThisWeek).toBe(0)
})

test('deleting a photo removes it from every collection', async () => {
  const { db } = await testStore()
  const album = createAlbum(db, 'Hanoi')
  seed(db, ['a', 'b'], album.id)
  addPhotos(db, 'gallery', ['a'])
  expect(
    getPhotoInfo(db, 'a')
      ?.usedIn.map((item) => item.id)
      .sort()
  ).toEqual([album.id, 'gallery'].sort())
  expect(deletePhotos(db, ['a', 'nope'])).toEqual(['a'])
  expect(photoIds(db, album.id)).toEqual(['b'])
  expect(photoIds(db, 'gallery')).toEqual([])
})
