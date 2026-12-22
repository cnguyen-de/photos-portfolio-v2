import { readdir } from 'node:fs/promises'
import sharp from 'sharp'
import { expect, test } from 'vitest'
import {
  InvalidImageError,
  photoFile,
  removePhotoFiles,
  storePhotoFiles,
} from '../../server/utils/storage'
import { testImage, testStore } from './helpers'

test('stores web sizes without enlarging and drops metadata such as GPS', async () => {
  const { paths } = await testStore()
  const bytes = await testImage(1000, 500)
    .withExif({ IFD3: { GPSLatitudeRef: 'N' } })
    .toBuffer()
  const photo = await storePhotoFiles(paths, bytes)
  expect(photo).toMatchObject({ width: 1000, height: 500 })
  const small = await sharp(photoFile(paths, photo.id, 'sm')).metadata()
  expect(small).toMatchObject({ format: 'webp', width: 640, height: 320 })
  expect(small.exif).toBeUndefined()
  await removePhotoFiles(paths, photo.id)
  expect(await readdir(paths.photos)).toEqual([])
})

test('turns portrait phone photos upright', async () => {
  const { paths } = await testStore()
  const bytes = await testImage(60, 40).withMetadata({ orientation: 6 }).toBuffer()
  expect(await storePhotoFiles(paths, bytes)).toMatchObject({ width: 40, height: 60 })
})

test('rejects files that are not images and leaves nothing behind', async () => {
  const { paths } = await testStore()
  await expect(storePhotoFiles(paths, Buffer.from('hello'))).rejects.toBeInstanceOf(
    InvalidImageError
  )
  expect(await readdir(paths.photos)).toEqual([])
  expect(await readdir(paths.tmp)).toEqual([])
})
