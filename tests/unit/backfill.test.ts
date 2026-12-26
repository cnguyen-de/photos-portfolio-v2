import { expect, test } from 'vitest'
import { backfill } from '../../scripts/backfill.ts'
import { collections, photos } from '../../server/db/schema.ts'
import { addNewPhoto, createAlbum, getCollection } from '../../server/utils/catalog.ts'
import { storePhotoFiles } from '../../server/utils/storage.ts'
import { testImage, testStore } from './helpers'

test('older photos and albums get their preview and address once', async () => {
  const { db, bindings } = await testStore()
  const album = await createAlbum(db, 'Hồ Tây')
  const twin = await createAlbum(db, 'Hồ Tây')
  const stored = await storePhotoFiles(bindings, await testImage())
  await addNewPhoto(db, album.id, { ...stored, name: 'a.jpg' })
  await db.update(photos).set({ preview: null })
  await db.update(collections).set({ slug: null })

  expect((await getCollection(db, album.id))?.slug).toBe(album.id)
  // the homepage and gallery lost their address here too, so four are added
  expect(await backfill(bindings)).toEqual({ slugs: 4, previews: 1 })
  expect((await getCollection(db, 'ho-tay'))?.photos[0]?.preview).toBe(stored.preview)
  expect((await getCollection(db, 'ho-tay-2'))?.id).toBe(twin.id)
  expect(await backfill(bindings)).toEqual({ slugs: 0, previews: 0 })
})
