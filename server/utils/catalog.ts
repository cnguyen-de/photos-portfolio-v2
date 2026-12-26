import { and, asc, count, desc, eq, inArray, sql } from 'drizzle-orm'
import type {
  AlbumSummaryDto,
  CollectionDto,
  LikeDto,
  PhotoDto,
  PhotoInfoDto,
  StatsDto,
} from '../../shared/types/api.ts'
import { collectionPhotos, collections, likes, photos } from '../db/schema.ts'
import type { Db } from './db.ts'

const NO_VISITOR = ''

/** One parameter for any number of ids, because D1 allows only 100 parameters in a statement. */
const listed = (ids: string[]) => sql`(select value from json_each(${JSON.stringify(ids)}))`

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

export async function hasCollection(db: Db, id: string) {
  const found = await db
    .select({ id: collections.id })
    .from(collections)
    .where(eq(collections.id, id))
    .get()
  return Boolean(found)
}

export async function getCollection(
  db: Db,
  id: string,
  visitorId = NO_VISITOR
): Promise<CollectionDto | null> {
  const [[collection], items] = await db.batch([
    db.select().from(collections).where(eq(collections.id, id)),
    db
      .select(photoColumns(visitorId))
      .from(collectionPhotos)
      .innerJoin(photos, eq(photos.id, collectionPhotos.photoId))
      .where(eq(collectionPhotos.collectionId, id))
      .orderBy(asc(collectionPhotos.position)),
  ])
  if (!collection) return null
  const { kind, title, description } = collection
  return { id, kind, title, description, photos: items satisfies PhotoDto[] }
}

export async function listAlbums(db: Db): Promise<AlbumSummaryDto[]> {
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
}

export async function createAlbum(
  db: Db,
  title: string,
  description = ''
): Promise<AlbumSummaryDto> {
  const id = crypto.randomUUID()
  await db
    .insert(collections)
    .values({ id, kind: 'album', title, description, createdAt: Date.now() })
  return { id, title, photoCount: 0, coverId: null }
}

export async function updateAlbum(
  db: Db,
  id: string,
  patch: { title?: string; description?: string }
) {
  const where = and(eq(collections.id, id), eq(collections.kind, 'album'))
  return (await db.update(collections).set(patch).where(where)).meta.changes > 0
}

type NewPhoto = Omit<typeof photos.$inferInsert, 'createdAt'>

const insertPhoto = (db: Db, photo: NewPhoto) =>
  db.insert(photos).values({ ...photo, createdAt: Date.now() })

const appendPhotos = (db: Db, collectionId: string, photoIds: string[]) =>
  db
    .insert(collectionPhotos)
    .select(
      sql`
        select ${collectionId}, photos.id, min(wanted.key) + 1 +
          (select coalesce(max(position), -1) from collection_photos where collection_id = ${collectionId})
        from json_each(${JSON.stringify(photoIds)}) as wanted
        join photos on photos.id = wanted.value
        group by photos.id`
    )
    .onConflictDoNothing()

/** Appends photos to a collection. Photos already in it keep their place. */
export async function addPhotos(db: Db, collectionId: string, photoIds: string[]) {
  await appendPhotos(db, collectionId, photoIds)
}

export async function addNewPhoto(db: Db, collectionId: string, photo: NewPhoto) {
  await db.batch([insertPhoto(db, photo), appendPhotos(db, collectionId, [photo.id])])
}

/** Puts the given photos in this order. Photos the caller did not know about follow at the end. */
export async function setOrder(db: Db, collectionId: string, photoIds: string[]) {
  await db.run(sql`
    update collection_photos set position = arranged.position
    from (
      select member.photo_id,
        row_number() over (order by wanted.place is null, wanted.place, member.position) - 1 as position
      from collection_photos as member
      left join (
        select value as photo_id, min(key) as place
        from json_each(${JSON.stringify(photoIds)}) group by value
      ) as wanted on wanted.photo_id = member.photo_id
      where member.collection_id = ${collectionId}
    ) as arranged
    where collection_photos.collection_id = ${collectionId}
      and collection_photos.photo_id = arranged.photo_id`)
}

/** Returns the ids of photos that no collection uses any more. Their files can go. */
export async function removePhotos(db: Db, collectionId: string, photoIds: string[]) {
  const [unused] = await db.batch([
    db
      .delete(photos)
      .where(
        and(
          inArray(photos.id, listed(photoIds)),
          sql`exists (select 1 from collection_photos where photo_id = ${photos.id} and collection_id = ${collectionId})`,
          sql`not exists (select 1 from collection_photos where photo_id = ${photos.id} and collection_id <> ${collectionId})`
        )
      )
      .returning({ id: photos.id }),
    db
      .delete(collectionPhotos)
      .where(
        and(
          eq(collectionPhotos.collectionId, collectionId),
          inArray(collectionPhotos.photoId, listed(photoIds))
        )
      ),
  ])
  return unused.map((row) => row.id)
}

/** Returns the ids of photos that no collection uses any more. Their files can go. */
export async function deleteAlbums(db: Db, ids: string[]) {
  const albums = sql`(select id from collections where kind = 'album' and id in ${listed(ids)})`
  const [unused] = await db.batch([
    db
      .delete(photos)
      .where(
        and(
          sql`${photos.id} in (select photo_id from collection_photos where collection_id in ${albums})`,
          sql`not exists (select 1 from collection_photos where photo_id = ${photos.id} and collection_id not in ${albums})`
        )
      )
      .returning({ id: photos.id }),
    db.delete(collections).where(inArray(collections.id, albums)),
  ])
  return unused.map((row) => row.id)
}

export async function setLike(
  db: Db,
  photoId: string,
  visitorId: string,
  liked: boolean
): Promise<LikeDto | null> {
  const change = liked
    ? db
        .insert(likes)
        .select(
          sql`select id, ${visitorId}, cast(${Date.now()} as integer) from photos where id = ${photoId}`
        )
        .onConflictDoNothing()
    : db.delete(likes).where(and(eq(likes.photoId, photoId), eq(likes.visitorId, visitorId)))
  const [, [photo]] = await db.batch([
    change,
    db
      .select({ likes: count(likes.visitorId) })
      .from(photos)
      .leftJoin(likes, eq(likes.photoId, photos.id))
      .where(eq(photos.id, photoId))
      .groupBy(photos.id),
  ])
  return photo ? { likes: photo.likes, liked } : null
}

/** Deletes photos everywhere. Returns the ids that existed, whose files can go. */
export async function deletePhotos(db: Db, ids: string[]) {
  const deleted = await db
    .delete(photos)
    .where(inArray(photos.id, listed(ids)))
    .returning({ id: photos.id })
  return deleted.map((row) => row.id)
}

const mostLiked = desc(sql`(select count(*) from ${likes} where ${likes.photoId} = ${photos.id})`)
const hasLikes = sql`exists (select 1 from ${likes} where ${likes.photoId} = ${photos.id})`

export async function listFavourites(
  db: Db,
  visitorId = NO_VISITOR,
  limit = 6
): Promise<PhotoDto[]> {
  return db
    .select(photoColumns(visitorId))
    .from(photos)
    .where(hasLikes)
    .orderBy(mostLiked, desc(photos.createdAt))
    .limit(limit)
}

export async function getPhotoInfo(db: Db, id: string): Promise<PhotoInfoDto | null> {
  const [[photo], usedIn] = await db.batch([
    db.select().from(photos).where(eq(photos.id, id)),
    db
      .select({ id: collections.id, kind: collections.kind, title: collections.title })
      .from(collectionPhotos)
      .innerJoin(collections, eq(collections.id, collectionPhotos.collectionId))
      .where(eq(collectionPhotos.photoId, id)),
  ])
  if (!photo) return null
  return { name: photo.name, addedAt: photo.createdAt, usedIn }
}

export async function getStats(db: Db, now = Date.now()): Promise<StatsDto> {
  const weekAgo = now - 7 * 24 * 60 * 60 * 1000
  const [totals, top] = await Promise.all([
    db.get<Omit<StatsDto, 'top'>>(sql`
      select (select count(*) from photos) as photos,
        (select count(*) from collections where kind = 'album') as albums,
        (select count(*) from likes) as likes,
        (select count(*) from likes where created_at > ${weekAgo}) as likesThisWeek`),
    listFavourites(db, NO_VISITOR, 5),
  ])
  return { ...totals, top }
}
