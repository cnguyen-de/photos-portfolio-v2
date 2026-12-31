import { expect, test } from 'vitest'
import {
  addNewPhoto,
  addPhotos,
  countLostPhotos,
  countRemovalLoss,
  createAlbum,
  createSection,
  deleteAlbums,
  deletePhotos,
  deleteSection,
  getCollection,
  getLikeNews,
  getPhotoInfo,
  getStats,
  listAlbums,
  listFavourites,
  listOutsideGallery,
  markLikesSeen,
  pickRandom,
  removePhotos,
  setAlbumOrder,
  setLike,
  setOrder,
  setSectionOrder,
  updateAlbum,
  updatePhoto,
  updateSection,
  withOwnLikes,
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
  const { photos } = (await getCollection(db, 'gallery'))!
  const [forAnna, forEve] = await Promise.all(
    ['anna', 'eve'].map((visitor) => withOwnLikes(db, photos, visitor))
  )
  expect(forAnna![0]).toMatchObject({ likes: 2, liked: true })
  expect(forEve![0]).toMatchObject({ likes: 2, liked: false })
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
  expect(await countLostPhotos(db, [album.id])).toBe(1)
  expect(await countLostPhotos(db, ['gallery'])).toBe(0)
  expect(await countRemovalLoss(db, album.id, ['shared', 'only'])).toBe(1)
  expect(await countRemovalLoss(db, album.id, ['shared'])).toBe(0)
  expect(await countRemovalLoss(db, 'gallery', ['only'])).toBe(0)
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
  expect(await listAlbums(db)).toMatchObject([
    { id: album.id, slug: 'hanoi', title: 'Hanoi', photoCount: 4, coverId: 'b' },
  ])
})

test('a chosen cover stays the cover until it leaves the album', async () => {
  const { db } = await testStore()
  const album = await createAlbum(db, 'Hanoi')
  await seed(db, ['a', 'b', 'c'], album.id)
  const cover = async () => (await listAlbums(db))[0]?.coverId
  await updateAlbum(db, album.id, { coverId: 'b' })
  await setOrder(db, album.id, ['c', 'a', 'b'])
  expect(await cover()).toBe('b')
  expect((await getCollection(db, album.id))?.coverId).toBe('b')
  await addPhotos(db, 'gallery', ['b'])
  await removePhotos(db, album.id, ['b'])
  expect(await cover()).toBe('c')
  expect((await getCollection(db, album.id))?.coverId).toBeNull()
  await updateAlbum(db, album.id, { coverId: 'c' })
  await deletePhotos(db, ['c'])
  expect(await cover()).toBe('a')
})

test('sections divide an album and give its photos back when they go', async () => {
  const { db } = await testStore()
  const album = await createAlbum(db, 'Hồ Hoàn Kiếm')
  await seed(db, ['a', 'b', 'c', 'd', 'e'], album.id)
  const shown = async () =>
    (await getCollection(db, album.id))?.photos.map(({ id, sectionId }) => [
      id,
      [spring, winter].indexOf(sectionId ?? ''),
    ])
  const spring = await createSection(db, album.id, { title: 'Spring', description: 'Mild' }, ['d'])
  const winter = await createSection(db, album.id, { title: 'Winter', description: '' }, ['e', 'a'])
  expect((await getCollection(db, album.id))?.sections).toEqual([
    { id: spring, title: 'Spring', description: 'Mild' },
    { id: winter, title: 'Winter', description: '' },
  ])
  const none = -1
  const [first, second] = [0, 1]
  // selected in any order, they keep the order of the page
  expect(await shown()).toEqual([
    ['b', none],
    ['c', none],
    ['d', first],
    ['a', second],
    ['e', second],
  ])
  expect((await listAlbums(db))[0]?.coverId).toBe('b')

  await addNewPhoto(db, album.id, { id: 'f', name: 'f', width: 3, height: 2 }, spring)
  await setOrder(db, album.id, ['c', 'd', 'e', 'b', 'a'], { ids: ['b', 'c'], sectionId: winter })
  expect(await shown()).toEqual([
    ['d', first],
    ['f', first],
    ['c', second],
    ['e', second],
    ['b', second],
    ['a', second],
  ])
  expect((await listAlbums(db))[0]?.coverId).toBe('d')

  await setSectionOrder(db, album.id, [winter])
  expect((await photoIds(db, album.id))?.join('')).toBe('cebadf')
  expect((await listAlbums(db))[0]?.coverId).toBe('c')
  expect(await updateSection(db, spring, { title: 'Early', description: '' })).toBe(true)
  expect(await deleteSection(db, winter)).toBe(true)
  expect(await deleteSection(db, winter)).toBe(false)
  expect(await updateSection(db, winter, { title: 'x', description: '' })).toBe(false)
  expect(await shown()).toEqual([
    ['c', none],
    ['e', none],
    ['b', none],
    ['a', none],
    ['d', first],
    ['f', first],
  ])
  expect(await deleteAlbums(db, [album.id])).toHaveLength(6)
})

test('photos never land in a section of another album', async () => {
  const { db } = await testStore()
  const one = await createAlbum(db, 'One')
  const two = await createAlbum(db, 'Two')
  await seed(db, ['a'], one.id)
  const foreign = await createSection(db, two.id, { title: 'Two', description: '' }, ['a'])
  await setOrder(db, one.id, ['a'], { ids: ['a'], sectionId: foreign })
  await addNewPhoto(db, one.id, { id: 'b', name: 'b', width: 3, height: 2 }, foreign)
  const photos = (await getCollection(db, one.id))?.photos
  expect(photos?.map(({ id, sectionId }) => [id, sectionId])).toEqual([
    ['a', null],
    ['b', null],
  ])
  expect((await getCollection(db, two.id))?.photos).toEqual([])
})

test('the description of a photo is the same everywhere', async () => {
  const { db } = await testStore()
  const album = await createAlbum(db, 'Hanoi')
  await seed(db, ['a'], album.id)
  await addPhotos(db, 'gallery', ['a'])
  expect((await getCollection(db, album.id))?.photos[0]?.description).toBe('')
  expect(await updatePhoto(db, 'a', { description: 'Sunrise' })).toBe(true)
  expect(await updatePhoto(db, 'nope', { description: 'Sunrise' })).toBe(false)
  for (const id of [album.id, 'gallery']) {
    expect((await getCollection(db, id))?.photos[0]?.description).toBe('Sunrise')
  }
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
  const favourites = await listFavourites(db)
  expect(favourites).toMatchObject([
    { id: 'c', likes: 2 },
    { id: 'a', likes: 1 },
  ])
  expect(await withOwnLikes(db, favourites, 'ben')).toMatchObject([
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

test('two albums that share a photo lose it only when both go', async () => {
  const { db } = await testStore()
  const one = await createAlbum(db, 'One')
  const two = await createAlbum(db, 'Two')
  await seed(db, ['shared'], one.id)
  await addPhotos(db, two.id, ['shared'])
  expect(await countLostPhotos(db, [one.id])).toBe(0)
  expect(await countLostPhotos(db, [one.id, two.id])).toBe(1)
})

test('albums keep the chosen order, and new ones follow at the end', async () => {
  const { db } = await testStore()
  const [a, b, c] = [
    await createAlbum(db, 'A'),
    await createAlbum(db, 'B'),
    await createAlbum(db, 'C'),
  ]
  await setAlbumOrder(db, [c.id, 'gone', 'gallery', a.id])
  await createAlbum(db, 'D')
  expect((await listAlbums(db)).map((album) => album.title)).toEqual(['C', 'A', 'B', 'D'])
  await setAlbumOrder(db, [b.id])
  expect((await listAlbums(db)).map((album) => album.title)).toEqual(['B', 'C', 'A', 'D'])
})

test('an album counts as updated when its photos or texts change, not its order', async () => {
  const { db } = await testStore()
  const album = await createAlbum(db, 'Hanoi', '', { createdAt: 1 })
  const other = await createAlbum(db, 'Hue', '', { createdAt: 2 })
  const updated = async () =>
    Object.fromEntries((await listAlbums(db)).map(({ id, updatedAt }) => [id, updatedAt]))
  expect(await updated()).toEqual({ [album.id]: 1, [other.id]: 2 })

  /** Whether a change counts, with a short wait because two could fall into one millisecond. */
  const counts = async (change: () => Promise<unknown>) => {
    const before = (await updated())[album.id]!
    await new Promise((resolve) => setTimeout(resolve, 3))
    await change()
    return (await updated())[album.id]! > before
  }
  let section = ''
  const text = { title: 'Spring', description: '' }
  expect(await counts(() => seed(db, ['a', 'b'], album.id))).toBe(true)
  expect(await counts(() => updateAlbum(db, album.id, { title: 'Hà Nội' }))).toBe(true)
  expect(await counts(() => updatePhoto(db, 'a', { description: 'Sunrise' }))).toBe(true)
  expect(await counts(async () => (section = await createSection(db, album.id, text)))).toBe(true)
  expect(await counts(() => updateSection(db, section, text))).toBe(true)
  await seed(db, ['c'], 'gallery')
  expect(await counts(() => addPhotos(db, album.id, ['c']))).toBe(true)
  expect(await counts(() => setOrder(db, album.id, ['b', 'a']))).toBe(false)
  expect(await counts(() => setAlbumOrder(db, [other.id, album.id]))).toBe(false)
  expect(await counts(() => setLike(db, 'a', 'anna', true))).toBe(false)
  expect((await updated())[other.id]).toBe(2)
})

test('an album is found by its address, which survives a new title', async () => {
  const { db } = await testStore()
  const first = await createAlbum(db, 'Hồ Tây')
  const second = await createAlbum(db, 'Ho Tay')
  const gallery = await createAlbum(db, 'Gallery')
  expect([first.slug, second.slug, gallery.slug]).toEqual(['ho-tay', 'ho-tay-2', 'gallery-2'])
  await updateAlbum(db, first.id, { title: 'West Lake' })
  expect(await getCollection(db, 'ho-tay')).toMatchObject({ id: first.id, title: 'West Lake' })
  expect(await getCollection(db, first.id)).toMatchObject({ slug: 'ho-tay' })
  expect((await getCollection(db, 'gallery'))?.kind).toBe('gallery')
})

test('each admin sees which likes are new to them', async () => {
  const { db } = await testStore()
  const album = await createAlbum(db, 'Hanoi')
  await seed(db, ['a', 'b'], 'gallery')
  await addPhotos(db, album.id, ['b'])
  await setLike(db, 'a', 'anna', true)
  await setLike(db, 'b', 'anna', true)
  const news = await getLikeNews(db, 'Bich@example.com')
  expect(news.unread).toBe(2)
  expect(Object.fromEntries(news.items.map((item) => [item.photo.id, item]))).toMatchObject({
    a: { newLikes: 1, place: { kind: 'gallery', slug: 'gallery' } },
    b: { newLikes: 1, place: { kind: 'album', slug: 'hanoi' } },
  })

  await markLikesSeen(db, 'bich@example.com', Date.now() + 1_000_000)
  await markLikesSeen(db, 'bich@example.com', 1)
  expect((await getLikeNews(db, 'bich@example.com')).unread).toBe(0)
  expect((await getLikeNews(db, 'other@example.com')).unread).toBe(2)
  await new Promise((resolve) => setTimeout(resolve, 5))
  await setLike(db, 'b', 'ben', true)
  expect(await getLikeNews(db, 'bich@example.com')).toMatchObject({
    unread: 1,
    items: [
      { photo: { id: 'b', likes: 2 }, newLikes: 1 },
      { photo: { id: 'a' }, newLikes: 0 },
    ],
  })
})

test('random photos come from the albums, name them, and leave out the gallery', async () => {
  const { db } = await testStore()
  const lake = await createAlbum(db, 'Hồ Tây')
  const sunset = await createAlbum(db, 'Sunset')
  await seed(db, ['a', 'b', 'c', 'shown'], lake.id)
  await addPhotos(db, sunset.id, ['a'])
  await seed(db, ['slide'], 'homepage')
  await addPhotos(db, 'gallery', ['shown'])

  const all = await listOutsideGallery(db)
  expect(all.map((photo) => photo.id).toSorted()).toEqual(['a', 'b', 'c'])
  expect(all.find((photo) => photo.id === 'a')?.albums).toEqual([
    { slug: 'ho-tay', title: 'Hồ Tây' },
    { slug: 'sunset', title: 'Sunset' },
  ])
  for (const include of ['a', 'b', 'c']) {
    expect(pickRandom(all, { include, limit: 1 })[0]?.id).toBe(include)
  }
  expect((await getCollection(db, 'gallery'))?.photos[0]?.albums).toHaveLength(1)
  expect((await getCollection(db, 'homepage'))?.photos[0]?.albums).toEqual([])
})
