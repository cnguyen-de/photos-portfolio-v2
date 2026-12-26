import { Buffer } from 'node:buffer'
import type { ImagesBinding, ReadableStream as WorkerStream } from '@cloudflare/workers-types'
import { PHOTO_SIZES, type PhotoSize } from '../../shared/utils/media.ts'
import type { Bindings } from './db.ts'

/** R2 deletes at most this many files at once. */
const MAX_DELETE = 1000
/** Longest side of the preview. It is stored in the database, so it must stay tiny. */
const PREVIEW_SIDE = 24

type Store = Pick<Bindings, 'PHOTOS' | 'IMAGES'>

export class InvalidImageError extends Error {}

export const photoKey = (id: string, file: PhotoSize | 'original') => `photos/${id}/${file}`

const photoKeys = (id: string) =>
  (['original', ...(Object.keys(PHOTO_SIZES) as PhotoSize[])] as const).map((file) =>
    photoKey(id, file)
  )

/** Shares the bytes instead of copying them, because a Worker has only 128 MB of memory. */
const streamOf = (bytes: Uint8Array) =>
  new ReadableStream({
    start(controller) {
      controller.enqueue(bytes)
      controller.close()
    },
  }) as unknown as WorkerStream

/** Upright, without metadata such as GPS, and never larger than the original. */
async function shrink(images: ImagesBinding, bytes: Uint8Array, side: number, quality = 82) {
  const result = await images
    .input(streamOf(bytes))
    .transform({ width: side, height: side, fit: 'scale-down' })
    .output({ format: 'image/webp', quality, anim: false })
  return new Uint8Array(await result.response().arrayBuffer())
}

export async function makePreview(images: ImagesBinding, bytes: Uint8Array) {
  return Buffer.from(await shrink(images, bytes, PREVIEW_SIDE, 50)).toString('base64')
}

async function readInfo(images: ImagesBinding, bytes: Uint8Array) {
  const info = await images.info(streamOf(bytes)).catch((error) => {
    throw new InvalidImageError('Not a readable image', { cause: error })
  })
  // An SVG has no size of its own and would come back unchanged.
  if (!('width' in info)) throw new InvalidImageError('Not a photo')
  return info
}

/** Stores the original and its web sizes. After a failure nothing is left behind. */
export async function storePhotoFiles({ PHOTOS, IMAGES }: Store, bytes: Uint8Array) {
  await readInfo(IMAGES, bytes)
  const sizes = await Promise.all(
    Object.entries(PHOTO_SIZES).map(async ([size, side]) => ({
      size: size as PhotoSize,
      side,
      file: await shrink(IMAGES, bytes, side),
    }))
  )
  const largest = sizes.reduce((a, b) => (b.side > a.side ? b : a))
  const smallest = sizes.reduce((a, b) => (b.side < a.side ? b : a))
  const [{ width, height }, preview] = await Promise.all([
    readInfo(IMAGES, largest.file),
    makePreview(IMAGES, smallest.file),
  ])

  const id = crypto.randomUUID()
  const saved = await Promise.allSettled([
    PHOTOS.put(photoKey(id, 'original'), bytes),
    ...sizes.map(({ size, file }) => PHOTOS.put(photoKey(id, size), file)),
  ])
  const failed = saved.find((result) => result.status === 'rejected')
  if (failed) {
    await removePhotoFiles({ PHOTOS }, [id])
    throw failed.reason
  }
  return { id, width, height, preview }
}

export async function removePhotoFiles({ PHOTOS }: Pick<Store, 'PHOTOS'>, ids: string[]) {
  const keys = ids.flatMap(photoKeys)
  for (let i = 0; i < keys.length; i += MAX_DELETE) {
    await PHOTOS.delete(keys.slice(i, i + MAX_DELETE))
  }
}
