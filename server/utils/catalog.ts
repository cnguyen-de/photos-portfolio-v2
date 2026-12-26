import type { D1Result } from '@cloudflare/workers-types'
import {
  and,
  asc,
  count,
  countDistinct,
  desc,
  eq,
  inArray,
  isNull,
  not,
  sql,
  type SQL,
} from 'drizzle-orm'
import type {
  AlbumSummaryDto,
  CollectionDto,
  CollectionKind,
  LikeDto,
  LikeNewsDto,
  PhotoDto,
  PhotoInfoDto,
  StatsDto,
} from '../../shared/types/api.ts'
import { slugify } from '../../shared/utils/slug.ts'
import { adminReads, collectionPhotos, collections, likes, photos } from '../db/schema.ts'
import type { Db } from './db.ts'

const NO_VISITOR = ''

/** One parameter for any number of ids, because D1 allows only 100 parameters in a statement. */
const listed = (ids: string[]) => sql`(select value from json_each(${JSON.stringify(ids)}))`

const photoColumns = (visitorId: string) => ({
  id: photos.id,
  name: photos.name,
  width: photos.width,
  height: photos.height,
  preview: photos.preview,
  likes: sql<number>`(select count(*) from ${likes} where ${likes.photoId} = ${photos.id})`,
  liked:
    sql<boolean>`exists (select 1 from ${likes} where ${likes.photoId} = ${photos.id} and ${likes.visitorId} = ${visitorId})`.mapWith(
      Boolean
    ),
  albums: sql<PhotoDto['albums']>`(
    select json_group_array(json_object('slug', coalesce(slug, id), 'title', title) order by collections.position)
    from collections join collection_photos on collection_id = id
    where photo_id = photos.id and kind = 'album')`.mapWith((json: string) => JSON.parse(json)),
})

export async function findKind(db: Db, id: string) {
  const found = await db
    .select({ kind: collections.kind })
    .from(collections)
    .where(eq(collections.id, id))
    .get()
  return found?.kind
}

const slugColumn = sql<string>`coalesce(${collections.slug}, ${collections.id})`

/** Finds a collection by its id or by its slug. */
export async function getCollection(
  db: Db,
  idOrSlug: string,
  visitorId = NO_VISITOR
): Promise<CollectionDto | null> {
  const id = sql`(select id from collections where id = ${idOrSlug} or slug = ${idOrSlug} order by id = ${idOrSlug} desc limit 1)`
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
  const { kind, title, description, slug } = collection
  return {
    id: collection.id,
    slug: slug ?? collection.id,
    kind,
    title,
    description,
    photos: items satisfies PhotoDto[],
  }
}

export async function listAlbums(db: Db): Promise<AlbumSummaryDto[]> {
  return db
    .select({
      id: collections.id,
      slug: slugColumn,
      title: collections.title,
      createdAt: collections.createdAt,
      coverId: photos.id,
      coverPreview: photos.preview,
      photoCount: sql<number>`(select count(*) from ${collectionPhotos} where ${collectionPhotos.collectionId} = ${collections.id})`,
    })
    .from(collections)
    .leftJoin(
      photos,
      sql`${photos.id} = (select ${collectionPhotos.photoId} from ${collectionPhotos} where ${collectionPhotos.collectionId} = ${collections.id} order by ${collectionPhotos.position} limit 1)`
    )
    .where(eq(collections.kind, 'album'))
    .orderBy(asc(collections.position), asc(collections.createdAt), asc(collections.id))
}

/** The first of `ho-tay`, `ho-tay-2`, `ho-tay-3` … that `save` accepts. */
async function claimSlug(title: string, save: (slug: string) => Promise<D1Result>) {
  const base = slugify(title)
  for (let n = 1; ; n++) {
    const slug = n === 1 ? base : `${base}-${n}`
    if ((await save(slug)).meta.changes > 0) return slug
  }
}

/** Adds an album at the end of the list. */
export async function createAlbum(
  db: Db,
  title: string,
  description = '',
  { id = crypto.randomUUID() as string, createdAt = Date.now() } = {}
): Promise<Pick<AlbumSummaryDto, 'id' | 'slug' | 'title'>> {
  const position = sql`(select max(position) + 1 from collections)`
  const slug = await claimSlug(title, (candidate) =>
    db
      .insert(collections)
      .values({ id, kind: 'album', slug: candidate, title, description, position, createdAt })
      .onConflictDoNothing({ target: collections.slug })
  )
  return { id, slug, title }
}

/** For albums that are older than the slugs. */
export async function addMissingSlugs(db: Db) {
  const albums = await db
    .select({ id: collections.id, title: collections.title })
    .from(collections)
    .where(isNull(collections.slug))
    .orderBy(asc(collections.position))
  for (const { id, title } of albums) {
    await claimSlug(title, (slug) =>
      db
        .update(collections)
        .set({ slug })
        .where(
          and(
            eq(collections.id, id),
            sql`not exists (select 1 from collections as other where other.slug = ${slug})`
          )
        )
    )
  }
  return albums.length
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

/** Puts the albums in this order. Albums the caller did not know about follow at the end. */
export async function setAlbumOrder(db: Db, ids: string[]) {
  await db.run(sql`
    update collections set position = arranged.position
    from (
      select album.id,
        row_number() over (order by wanted.place is null, wanted.place, album.position) as position
      from collections as album
      left join (
        select value as id, min(key) as place
        from json_each(${JSON.stringify(ids)}) group by value
      ) as wanted on wanted.id = album.id
      where album.kind = 'album'
    ) as arranged
    where collections.id = arranged.id`)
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

const albumsIn = (ids: string[]) =>
  sql`(select id from collections where kind = 'album' and id in ${listed(ids)})`

const onlyIn = (albums: SQL) =>
  and(
    sql`${photos.id} in (select photo_id from collection_photos where collection_id in ${albums})`,
    sql`not exists (select 1 from collection_photos where photo_id = ${photos.id} and collection_id not in ${albums})`
  )

/** How many photos `deleteAlbums` would delete for good. */
export const countLostPhotos = (db: Db, ids: string[]) => db.$count(photos, onlyIn(albumsIn(ids)))

/** Returns the ids of photos that no collection uses any more. Their files can go. */
export async function deleteAlbums(db: Db, ids: string[]) {
  const albums = albumsIn(ids)
  const [unused] = await db.batch([
    db.delete(photos).where(onlyIn(albums)).returning({ id: photos.id }),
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

/**
 * Photos from the albums that are not in the gallery, different ones each time. `include` is one that
 * must be there, because a link points to it.
 */
export async function listRandom(
  db: Db,
  visitorId = NO_VISITOR,
  { include = '', limit = 12 } = {}
): Promise<PhotoDto[]> {
  const inKind = (kind: CollectionKind) =>
    sql`${photos.id} in (select photo_id from collection_photos join collections on id = collection_id where kind = ${kind})`
  return db
    .select(photoColumns(visitorId))
    .from(photos)
    .where(and(inKind('album'), not(inKind('gallery'))))
    .orderBy(desc(sql`${photos.id} = ${include}`), sql`random()`)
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

/** The latest liked photos, and which of those likes this admin has not seen yet. */
export async function getLikeNews(db: Db, email: string, limit = 30): Promise<LikeNewsDto> {
  const seenAt = sql`coalesce((select seen_at from admin_reads where email = ${email.toLowerCase()}), 0)`
  const lastLikedAt = sql<number>`(select max(created_at) from likes where photo_id = photos.id)`
  const newLikes = sql<number>`(select count(*) from likes where photo_id = photos.id and created_at > ${seenAt})`
  const place = sql<string>`(
    select json_object('kind', kind, 'slug', coalesce(slug, id))
    from collections join collection_photos on collection_id = id
    where photo_id = photos.id
    order by kind = 'album' desc, kind = 'gallery' desc, collections.position limit 1)`
  const [rows, [unread]] = await db.batch([
    db
      .select({ photo: photoColumns(NO_VISITOR), lastLikedAt, newLikes, place })
      .from(photos)
      .where(hasLikes)
      .orderBy(desc(lastLikedAt))
      .limit(limit),
    db
      .select({ photos: countDistinct(likes.photoId) })
      .from(likes)
      .where(sql`${likes.createdAt} > ${seenAt}`),
  ])
  return {
    unread: unread?.photos ?? 0,
    items: rows.map((row) => ({ ...row, place: JSON.parse(row.place) })),
  }
}

/** Never moves back, and never into the future, where it would hide likes that are still to come. */
export async function markLikesSeen(db: Db, email: string, until: number) {
  const seenAt = Math.min(until, Date.now())
  await db
    .insert(adminReads)
    .values({ email: email.toLowerCase(), seenAt })
    .onConflictDoUpdate({
      target: adminReads.email,
      set: { seenAt: sql`max(${adminReads.seenAt}, excluded.seen_at)` },
    })
}
