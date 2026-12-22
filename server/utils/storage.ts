import { randomUUID } from 'node:crypto'
import { mkdir, mkdtemp, readdir, rename, rm, stat, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import sharp from 'sharp'
import { PHOTO_SIZES, type PhotoSize } from '../../shared/utils/media'

const STALE_MS = 24 * 60 * 60 * 1000
const MAX_INPUT_PIXELS = 150_000_000

export class InvalidImageError extends Error {}

export function dataPaths(dataDir: string) {
  const root = resolve(dataDir)
  return {
    root,
    db: join(root, 'photos.sqlite'),
    photos: join(root, 'photos'),
    tmp: join(root, 'tmp'),
    import: join(root, 'import'),
  }
}

export type DataPaths = ReturnType<typeof dataPaths>

export async function prepareDataDir(paths: DataPaths) {
  for (const dir of [paths.photos, paths.tmp, paths.import]) await mkdir(dir, { recursive: true })
  // During a redeploy the old container may still be writing here, so only old leftovers go.
  for (const name of await readdir(paths.tmp)) {
    const entry = join(paths.tmp, name)
    const info = await stat(entry).catch(() => null)
    if (info && Date.now() - info.mtimeMs > STALE_MS)
      await rm(entry, { recursive: true, force: true })
  }
}

export const photoFile = (paths: DataPaths, id: string, size: PhotoSize) =>
  join(paths.photos, id, `${size}.webp`)

export const originalFile = (paths: DataPaths, id: string) => join(paths.photos, id, 'original')

/** Writes the original and its web sizes. The photo directory appears complete or not at all. */
export async function storePhotoFiles(paths: DataPaths, bytes: Buffer) {
  const id = randomUUID()
  const work = await mkdtemp(join(paths.tmp, 'photo-'))
  try {
    let width = 0
    let height = 0
    try {
      for (const [size, px] of Object.entries(PHOTO_SIZES)) {
        const info = await sharp(bytes, { limitInputPixels: MAX_INPUT_PIXELS })
          .rotate()
          .resize({ width: px, height: px, fit: 'inside', withoutEnlargement: true })
          .webp({ quality: 82 })
          .toFile(join(work, `${size}.webp`))
        width = info.width
        height = info.height
      }
    } catch (error) {
      throw new InvalidImageError('Not a readable image', { cause: error })
    }
    await writeFile(join(work, 'original'), bytes)
    await rename(work, join(paths.photos, id))
    return { id, width, height }
  } catch (error) {
    await rm(work, { recursive: true, force: true })
    throw error
  }
}

export const removePhotoFiles = (paths: DataPaths, id: string) =>
  rm(join(paths.photos, id), { recursive: true, force: true })
