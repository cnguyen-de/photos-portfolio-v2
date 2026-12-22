import { readFile } from 'node:fs/promises'
import { basename, join } from 'node:path'
import { eq } from 'drizzle-orm'
import { z } from 'zod'
import type { ImportReportDto } from '../../shared/types/api'
import { collections, photos } from '../db/schema'
import { addPhotos, getCollection, insertPhoto, reorder } from './catalog'
import type { Db } from './db'
import { type DataPaths, InvalidImageError, removePhotoFiles, storePhotoFiles } from './storage'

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

export async function fetchLegacyCollections(): Promise<LegacyCollection[]> {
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

/** Prefers a file in the import folder, because v1's storage bucket may refuse downloads. */
export async function loadLegacyPhoto(paths: DataPaths, photo: LegacyPhoto) {
  const fileName = basename(photo.path)
  for (const candidate of new Set([
    fileName,
    fileName.normalize('NFC'),
    fileName.normalize('NFD'),
  ])) {
    const local = await readFile(join(paths.import, candidate)).catch(() => null)
    if (local) return local
  }
  const response = await fetch(photo.url, { signal: AbortSignal.timeout(60_000) }).catch(() => null)
  return response?.ok ? Buffer.from(await response.arrayBuffer()) : null
}

type LoadPhoto = (photo: LegacyPhoto) => Promise<Buffer | null>

/**
 * Safe to repeat: known photos are reused and only what is missing gets added. Late arrivals take
 * their v1 position unless the owner has reordered the collection.
 */
export async function importCollections(
  db: Db,
  paths: DataPaths,
  legacy: LegacyCollection[],
  load: LoadPhoto,
  report: ImportReportDto
) {
  const unavailable = new Set<string>()

  async function resolvePhoto(photo: LegacyPhoto) {
    const known = db
      .select({ id: photos.id })
      .from(photos)
      .where(eq(photos.legacyPath, photo.path))
      .get()
    if (known) return known.id
    if (unavailable.has(photo.path)) return null
    const bytes = await load(photo)
    const stored =
      bytes &&
      (await storePhotoFiles(paths, bytes).catch((error) => {
        if (error instanceof InvalidImageError) return null
        throw error
      }))
    if (!stored) {
      unavailable.add(photo.path)
      report.missing.push(photo.path)
      return null
    }
    try {
      insertPhoto(db, { ...stored, name: photo.name, legacyPath: photo.path })
    } catch (error) {
      await removePhotoFiles(paths, stored.id)
      throw error
    }
    report.imported++
    return stored.id
  }

  report.total = legacy.reduce((sum, collection) => sum + collection.photos.length, 0)
  for (const collection of legacy) {
    if (collection.album) {
      db.insert(collections)
        .values({
          id: collection.id,
          kind: 'album',
          ...collection.album,
          createdAt: Number(collection.id.replace(/\D/g, '')) || Date.now(),
        })
        .onConflictDoNothing()
        .run()
    }
    const before = getCollection(db, collection.id)?.photos.map((photo) => photo.id) ?? []
    const ids: string[] = []
    for (const photo of collection.photos) {
      const id = await resolvePhoto(photo)
      report.done++
      if (!id) continue
      ids.push(id)
      addPhotos(db, collection.id, [id])
    }
    const imported = new Set(ids)
    const untouched = [...imported].filter((id) => before.includes(id))
    if (untouched.every((id, i) => before[i] === id)) {
      reorder(db, collection.id, (now) => [...imported, ...now.filter((id) => !imported.has(id))])
    }
  }
}

let current: ImportReportDto | null = null

export const importStatus = () => current

export function startImport(db: Db, paths: DataPaths) {
  if (current?.state === 'running') return current
  const report: ImportReportDto = { state: 'running', total: 0, done: 0, imported: 0, missing: [] }
  current = report
  fetchLegacyCollections()
    .then((legacy) =>
      importCollections(db, paths, legacy, (photo) => loadLegacyPhoto(paths, photo), report)
    )
    .then(() => {
      report.state = 'finished'
    })
    .catch((error) => {
      console.error('v1 import failed', error)
      report.state = 'failed'
    })
  return report
}
