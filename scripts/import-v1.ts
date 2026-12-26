/**
 * Copies the homepage, gallery and albums of the old site, once `pnpm db:local` or `pnpm run deploy`
 * has created the database. It only reads from the old site, and it can run again: it keeps what is
 * already here and adds what is missing.
 *
 *   node scripts/import-v1.ts <folder with image files>            # this machine
 *   node scripts/import-v1.ts <folder with image files> --remote   # the real site
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { basename, join } from 'node:path'
import { parseArgs } from 'node:util'
import { getPlatformProxy, unstable_readConfig } from 'wrangler'
import { z } from 'zod'
import { collections, photos } from '../server/db/schema.ts'
import { addPhotos, getCollection, setOrder } from '../server/utils/catalog.ts'
import { type Bindings, openDb } from '../server/utils/db.ts'
import { InvalidImageError, removePhotoFiles, storePhotoFiles } from '../server/utils/storage.ts'
import { MAX_UPLOAD_BYTES } from '../shared/utils/media.ts'

const FIRESTORE =
  'https://firestore.googleapis.com/v1/projects/photos-portfolio-300318/databases/(default)/documents'
const STORAGE_HOST = 'firebasestorage.googleapis.com'

const text = z.object({ stringValue: z.string() })
const photoFields = z.object({ name: text, url: text })
const listing = <T extends z.ZodType>(fields: T) =>
  z.object({
    documents: z.array(z.object({ name: z.string(), fields })).default([]),
    nextPageToken: z.string().optional(),
  })
const photoListing = listing(photoFields)
const albumListing = listing(
  z.object({
    title: text,
    description: text.optional(),
    photos: z
      .object({
        arrayValue: z.object({
          values: z.array(z.object({ mapValue: z.object({ fields: photoFields }) })).default([]),
        }),
      })
      .optional(),
  })
)

interface LegacyPhoto {
  name: string
  url: string
  /** Object path in v1's storage bucket. Two v1 entries with the same path are the same file. */
  path: string
}

export interface LegacyCollection {
  id: string
  album: { title: string; description: string } | null
  photos: LegacyPhoto[]
}

function parsePhoto(fields: z.infer<typeof photoFields>): LegacyPhoto | null {
  const url = fields.url.stringValue
  if (!URL.canParse(url)) return null
  const { hostname, pathname } = new URL(url)
  const object = pathname.split('/o/')[1]
  if (hostname !== STORAGE_HOST || !object) return null
  return { name: fields.name.stringValue, url, path: decodeURIComponent(object) }
}

const present = <T>(value: T | null): value is T => value !== null

async function fetchAll<T>(
  collection: string,
  schema: z.ZodType<{ documents: T[]; nextPageToken?: string }>
) {
  const documents: T[] = []
  let pageToken = ''
  do {
    const url = `${FIRESTORE}/${collection}?pageSize=300&pageToken=${encodeURIComponent(pageToken)}`
    const response = await fetch(url, { signal: AbortSignal.timeout(30_000) })
    if (!response.ok) throw new Error(`Firestore answered ${response.status} for ${collection}`)
    const page = schema.parse(await response.json())
    documents.push(...page.documents)
    pageToken = page.nextPageToken ?? ''
  } while (pageToken)
  return documents
}

async function fetchLegacyCollections(): Promise<LegacyCollection[]> {
  const [homepage, gallery, albums] = await Promise.all([
    fetchAll('homepage', photoListing),
    fetchAll('gallery', photoListing),
    fetchAll('albums', albumListing),
  ])
  const listed = (id: string, docs: typeof homepage): LegacyCollection => ({
    id,
    album: null,
    photos: docs.map((doc) => parsePhoto(doc.fields)).filter(present),
  })
  return [
    listed('homepage', homepage),
    listed('gallery', gallery),
    ...albums.map(({ name, fields }) => ({
      id: basename(name),
      album: {
        title: fields.title.stringValue,
        description: fields.description?.stringValue ?? '',
      },
      photos: (fields.photos?.arrayValue.values ?? [])
        .map((value) => parsePhoto(value.mapValue.fields))
        .filter(present),
    })),
  ]
}

/** Prefers a file in the folder, because v1's storage bucket may refuse downloads. */
async function loadLegacyPhoto(folder: string, photo: LegacyPhoto) {
  const fileName = basename(photo.path)
  for (const candidate of new Set([
    fileName,
    fileName.normalize('NFC'),
    fileName.normalize('NFD'),
  ])) {
    const local = await readFile(join(folder, candidate)).catch(() => null)
    if (local) return new Uint8Array(local)
  }
  const response = await fetch(photo.url, { signal: AbortSignal.timeout(60_000) }).catch(() => null)
  return response?.ok ? new Uint8Array(await response.arrayBuffer()) : null
}

export interface ImportReport {
  imported: number
  /** v1 storage paths without a usable image file, and why. */
  missing: { path: string; reason: 'not found' | 'too large' | 'not an image' }[]
}

type LoadPhoto = (photo: LegacyPhoto) => Promise<Uint8Array<ArrayBuffer> | null>

/**
 * Safe to repeat: known photos are reused and only what is missing gets added. Late arrivals take
 * their v1 position unless the owner has reordered the collection.
 */
export async function importCollections(
  bindings: Pick<Bindings, 'DB' | 'PHOTOS' | 'IMAGES'>,
  legacy: LegacyCollection[],
  load: LoadPhoto,
  parallel = 1
) {
  const db = openDb(bindings.DB)
  const report: ImportReport = { imported: 0, missing: [] }
  const known = await db.select({ id: photos.id, path: photos.legacyPath }).from(photos)
  const idOf = new Map(known.map(({ id, path }) => [path, id]))

  async function store(photo: LegacyPhoto) {
    const bytes = await load(photo)
    if (!bytes) return 'not found'
    if (bytes.length > MAX_UPLOAD_BYTES) return 'too large'
    return storePhotoFiles(bindings, bytes).catch((error) => {
      if (error instanceof InvalidImageError) return 'not an image' as const
      throw error
    })
  }

  async function importPhoto(photo: LegacyPhoto) {
    const stored = await store(photo)
    if (typeof stored === 'string') {
      report.missing.push({ path: photo.path, reason: stored })
      return
    }
    try {
      await db
        .insert(photos)
        .values({ ...stored, name: photo.name, legacyPath: photo.path, createdAt: Date.now() })
    } catch (error) {
      await removePhotoFiles(bindings, [stored.id])
      throw error
    }
    idOf.set(photo.path, stored.id)
    report.imported++
  }

  const wanted = new Map(legacy.flatMap((item) => item.photos).map((photo) => [photo.path, photo]))
  const queue = [...wanted.values()].filter((photo) => !idOf.has(photo.path))
  const work = async () => {
    for (let photo = queue.shift(); photo; photo = queue.shift()) await importPhoto(photo)
  }
  await Promise.all(Array.from({ length: parallel }, work))

  for (const { id: collectionId, album, photos: entries } of legacy) {
    if (album) {
      const createdAt = Number(collectionId.replace(/\D/g, '')) || Date.now()
      await db
        .insert(collections)
        .values({ id: collectionId, kind: 'album', ...album, createdAt })
        .onConflictDoNothing()
    }
    const imported = [
      ...new Set(entries.map((photo) => idOf.get(photo.path)).filter((id) => id !== undefined)),
    ]
    if (!imported.length) continue
    const before = (await getCollection(db, collectionId))?.photos.map((photo) => photo.id) ?? []
    await addPhotos(db, collectionId, imported)
    const untouched = imported.filter((id) => before.includes(id))
    if (untouched.every((id, i) => before[i] === id)) await setOrder(db, collectionId, imported)
  }
  return report
}

/** The same storage as in wrangler.jsonc, but the real one instead of the copy on this machine. */
async function writeRemoteConfig() {
  const { name, compatibility_date, d1_databases, r2_buckets } = unstable_readConfig({
    config: 'wrangler.jsonc',
  })
  const remote = <T extends object>(items: T[]) => items.map((item) => ({ ...item, remote: true }))
  const config = {
    name,
    compatibility_date,
    d1_databases: remote(d1_databases),
    r2_buckets: remote(r2_buckets),
    images: { binding: 'IMAGES', remote: true },
  }
  await mkdir('.wrangler', { recursive: true })
  await writeFile('.wrangler/import-v1.json', JSON.stringify(config))
  return '.wrangler/import-v1.json'
}

if (import.meta.main) {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: { remote: { type: 'boolean', default: false } },
  })
  const [folder] = positionals
  if (!folder) throw new Error('Usage: node scripts/import-v1.ts <folder> [--remote]')
  const configPath = values.remote ? await writeRemoteConfig() : 'wrangler.jsonc'
  const { env, dispose } = await getPlatformProxy<Bindings>({ configPath })
  try {
    const legacy = await fetchLegacyCollections()
    const load = (photo: LegacyPhoto) => loadLegacyPhoto(folder, photo)
    // The storage on this machine hangs when several photos arrive at once.
    const { imported, missing } = await importCollections(env, legacy, load, values.remote ? 6 : 1)
    for (const { path, reason } of missing) console.log(`${reason}: ${path}`)
    console.log(`${imported} new photos, ${missing.length} without a usable image file`)
  } finally {
    await dispose()
  }
}
