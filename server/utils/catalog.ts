import { randomUUID } from 'node:crypto'
import { and, asc, count, desc, eq, inArray, notExists, type SQL, sql } from 'drizzle-orm'
import type {
  AlbumSummaryDto,
  CollectionDto,
  LikeDto,
  PhotoDto,
  PhotoInfoDto,
  StatsDto,
} from '../../shared/types/api'
import { collectionPhotos, collections, likes, photos } from '../db/schema'
import type { Db } from './db'

const NO_VISITOR = ''

const photoColumns = (visitorId: string) => ({
  id: photos.id,
  name: photos.name,
  width: photos.width,
  height: photos.height,
  likes: sql<number>`(select count(*) from ${likes} where ${likes.photoId} = ${photos.id})`,
  liked:
    sql<boolean>`exists (select 1 from ${likes} where ${likes.photoId} = ${photos.id} and ${likes.visitorId} = ${visitorId})`.mapWith(
      Boolean
    ),
})

export function getCollection(db: Db, id: string, visitorId = NO_VISITOR): CollectionDto | null {
  const collection = db.select().from(collections).where(eq(collections.id, id)).get()
  if (!collection) return null
  const items: PhotoDto[] = db
    .select(photoColumns(visitorId))
    .from(collectionPhotos)
    .innerJoin(photos, eq(photos.id, collectionPhotos.photoId))
    .where(eq(collectionPhotos.collectionId, id))
    .orderBy(asc(collectionPhotos.position))
    .all()
  const { kind, title, description } = collection
  return { id, kind, title, description, photos: items }
}

export function listAlbums(db: Db): AlbumSummaryDto[] {
  return db
    .select({
      id: collections.id,
      title: collections.title,
      photoCount: sql<number>`(select count(*) from ${collectionPhotos} where ${collectionPhotos.collectionId} = ${collections.id})`,
      coverId: sql<
        string | null
      >`(select ${collectionPhotos.photoId} from ${collectionPhotos} where ${collectionPhotos.collectionId} = ${collections.id} order by ${collectionPhotos.position} limit 1)`,
    })
    .from(collections)
    .where(eq(collections.kind, 'album'))
    .orderBy(asc(collections.createdAt), asc(collections.id))
    .all()
}

export function createAlbum(db: Db, title: string, description = ''): AlbumSummaryDto {
  const id = randomUUID()
  db.insert(collections)
    .values({ id, kind: 'album', title, description, createdAt: Date.now() })
    .run()
  return { id, title, photoCount: 0, coverId: null }
}

export function updateAlbum(db: Db, id: string, patch: { title?: string; description?: string }) {
  const where = and(eq(collections.id, id), eq(collections.kind, 'album'))
  return db.update(collections).set(patch).where(where).run().changes > 0
}

export function insertPhoto(db: Db, photo: Omit<typeof photos.$inferInsert, 'createdAt'>) {
  db.insert(photos)
    .values({ ...photo, createdAt: Date.now() })
    .run()
}

/** Appends photos to a collection. Photos already in it keep their place. */
export function addPhotos(db: Db, collectionId: string, photoIds: string[]) {
  db.transaction((tx) => {
    const known = tx
      .select({ id: photos.id })
      .from(photos)
      .where(inArray(photos.id, photoIds))
      .all()
      .map((row) => row.id)
    const last = tx
      .select({ max: sql<number>`coalesce(max(${collectionPhotos.position}), -1)` })
      .from(collectionPhotos)
      .where(eq(collectionPhotos.collectionId, collectionId))
      .get()!.max
    const values = photoIds
      .filter((id) => known.includes(id))
      .map((photoId, i) => ({ collectionId, photoId, position: last + 1 + i }))
    if (values.length) tx.insert(collectionPhotos).values(values).onConflictDoNothing().run()
  })
}

type Tx = Parameters<Parameters<Db['transaction']>[0]>[0]

/** Rewrites a collection's order. `arrange` gets the current photo ids and returns them reordered. */
export function reorder(db: Db, collectionId: string, arrange: (current: string[]) => string[]) {
  db.transaction((tx) => {
    const inCollection = eq(collectionPhotos.collectionId, collectionId)
    const current = tx
      .select({ photoId: collectionPhotos.photoId })
      .from(collectionPhotos)
      .where(inCollection)
      .orderBy(asc(collectionPhotos.position))
      .all()
      .map((row) => row.photoId)
    arrange(current).forEach((photoId, position) => {
      tx.update(collectionPhotos)
        .set({ position })
        .where(and(inCollection, eq(collectionPhotos.photoId, photoId)))
        .run()
    })
  })
}

/** Puts the given photos in this order. Photos the caller did not know about follow at the end. */
export function setOrder(db: Db, collectionId: string, photoIds: string[]) {
  reorder(db, collectionId, (current) => {
    const known = new Set(current)
    const wanted = new Set(photoIds.filter((id) => known.has(id)))
    return [...wanted, ...current.filter((id) => !wanted.has(id))]
  })
}

function deleteUnused(tx: Tx, candidateIds: string[]) {
  if (!candidateIds.length) return []
  const usage = tx
    .select({ one: sql`1` })
    .from(collectionPhotos)
    .where(eq(collectionPhotos.photoId, photos.id))
  return tx
    .delete(photos)
    .where(and(inArray(photos.id, candidateIds), notExists(usage)))
    .returning({ id: photos.id })
    .all()
    .map((row) => row.id)
}

/** Returns the ids of photos that no collection uses any more. Their files can go. */
export function removePhotos(db: Db, collectionId: string, photoIds: string[]) {
  return db.transaction((tx) => {
    const removed = tx
      .delete(collectionPhotos)
      .where(
        and(
          eq(collectionPhotos.collectionId, collectionId),
          inArray(collectionPhotos.photoId, photoIds)
        )
      )
      .returning({ id: collectionPhotos.photoId })
      .all()
    return deleteUnused(
      tx,
      removed.map((row) => row.id)
    )
  })
}

/** Returns the ids of photos that no collection uses any more. Their files can go. */
export function deleteAlbums(db: Db, ids: string[]) {
  return db.transaction((tx) => {
    const albumIds = tx
      .select({ id: collections.id })
      .from(collections)
      .where(and(inArray(collections.id, ids), eq(collections.kind, 'album')))
      .all()
      .map((row) => row.id)
    if (!albumIds.length) return []
    const members = tx
      .selectDistinct({ id: collectionPhotos.photoId })
      .from(collectionPhotos)
      .where(inArray(collectionPhotos.collectionId, albumIds))
      .all()
    tx.delete(collections).where(inArray(collections.id, albumIds)).run()
    return deleteUnused(
      tx,
      members.map((row) => row.id)
    )
  })
}

export function setLike(
  db: Db,
  photoId: string,
  visitorId: string,
  liked: boolean
): LikeDto | null {
  const exists = db.select({ id: photos.id }).from(photos).where(eq(photos.id, photoId)).get()
  if (!exists) return null
  if (liked) {
    db.insert(likes)
      .values({ photoId, visitorId, createdAt: Date.now() })
      .onConflictDoNothing()
      .run()
  } else {
    db.delete(likes)
      .where(and(eq(likes.photoId, photoId), eq(likes.visitorId, visitorId)))
      .run()
  }
  const { total } = db
    .select({ total: count() })
    .from(likes)
    .where(eq(likes.photoId, photoId))
    .get()!
  return { likes: total, liked }
}

/** Deletes photos everywhere. Returns the ids that existed, whose files can go. */
export function deletePhotos(db: Db, ids: string[]) {
  return db
    .delete(photos)
    .where(inArray(photos.id, ids))
    .returning({ id: photos.id })
    .all()
    .map((row) => row.id)
}

const mostLiked = desc(sql`(select count(*) from ${likes} where ${likes.photoId} = ${photos.id})`)
const hasLikes = sql`exists (select 1 from ${likes} where ${likes.photoId} = ${photos.id})`

export function listFavourites(db: Db, visitorId = NO_VISITOR, limit = 6): PhotoDto[] {
  return db
    .select(photoColumns(visitorId))
    .from(photos)
    .where(hasLikes)
    .orderBy(mostLiked, desc(photos.createdAt))
    .limit(limit)
    .all()
}

export function getPhotoInfo(db: Db, id: string): PhotoInfoDto | null {
  const photo = db.select().from(photos).where(eq(photos.id, id)).get()
  if (!photo) return null
  const usedIn = db
    .select({ id: collections.id, kind: collections.kind, title: collections.title })
    .from(collectionPhotos)
    .innerJoin(collections, eq(collections.id, collectionPhotos.collectionId))
    .where(eq(collectionPhotos.photoId, id))
    .all()
  return { name: photo.name, addedAt: photo.createdAt, usedIn }
}

export function getStats(db: Db, now = Date.now()): StatsDto {
  const total = (query: SQL) => db.get<{ n: number }>(query).n
  const weekAgo = now - 7 * 24 * 60 * 60 * 1000
  return {
    photos: total(sql`select count(*) as n from ${photos}`),
    albums: total(
      sql`select count(*) as n from ${collections} where ${collections.kind} = 'album'`
    ),
    likes: total(sql`select count(*) as n from ${likes}`),
    likesThisWeek: total(
      sql`select count(*) as n from ${likes} where ${likes.createdAt} > ${weekAgo}`
    ),
    top: listFavourites(db, NO_VISITOR, 5),
  }
}
