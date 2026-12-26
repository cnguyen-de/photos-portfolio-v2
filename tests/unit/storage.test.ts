import sharp from 'sharp'
import { expect, test } from 'vitest'
import {
  InvalidImageError,
  photoKey,
  removePhotoFiles,
  storePhotoFiles,
} from '../../server/utils/storage.ts'
import { sharpImage, storedFiles, testStore } from './helpers'

test('stores web sizes without enlarging and drops metadata such as GPS', async () => {
  const { bindings } = await testStore()
  const bytes = await sharpImage(1000, 500)
    .withExif({ IFD3: { GPSLatitudeRef: 'N' } })
    .toBuffer()
  const photo = await storePhotoFiles(bindings, new Uint8Array(bytes))
  expect(photo).toMatchObject({ width: 1000, height: 500 })
  const file = await bindings.PHOTOS.get(photoKey(photo.id, 'sm'))
  const small = await sharp(await file!.arrayBuffer()).metadata()
  expect(small).toMatchObject({ format: 'webp', width: 640, height: 320 })
  expect(small.exif).toBeUndefined()
  expect(await storedFiles()).toHaveLength(4)
  const preview = await sharp(Buffer.from(photo.preview, 'base64')).metadata()
  expect(preview).toMatchObject({ format: 'webp', width: 24, height: 12 })
  await removePhotoFiles(bindings, [photo.id])
  expect(await storedFiles()).toEqual([])
})

test('turns portrait phone photos upright', async () => {
  const { bindings } = await testStore()
  const bytes = await sharpImage(60, 40).withMetadata({ orientation: 6 }).toBuffer()
  expect(await storePhotoFiles(bindings, new Uint8Array(bytes))).toMatchObject({
    width: 40,
    height: 60,
  })
})

test('rejects files that are not images and leaves nothing behind', async () => {
  const { bindings } = await testStore()
  await expect(storePhotoFiles(bindings, new TextEncoder().encode('hello'))).rejects.toBeInstanceOf(
    InvalidImageError
  )
  expect(await storedFiles()).toEqual([])
})
