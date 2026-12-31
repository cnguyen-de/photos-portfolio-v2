import type { D1Result } from '@cloudflare/workers-types'
import { and, asc, count, countDistinct, desc, eq, inArray, not, sql, type SQL } from 'drizzle-orm'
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
import { adminReads, collectionPhotos, collections, likes, photos, sections } from '../db/schema.ts'
import type { Db } from './db.ts'

/** One parameter for any number of ids, because D1 allows only 100 parameters in a statement. */
const listed = (ids: string[]) => sql`(select value from json_each(${JSON.stringify(ids)}))`

/** The place of each id in a wanted order, as a table to join. An id given twice counts once. */
const wantedOrder = (ids: string[]) =>
  sql`(select value as id, min(key) as place from json_each(${JSON.stringify(ids)}) group by value) as wanted`

const photoColumns = {
  id: photos.id,
  name: photos.name,
  width: photos.width,
  height: photos.height,
  description: photos.description,
  likes: sql<number>`(select count(*) from ${likes} where ${likes.photoId} = ${photos.id})`,
  /** The same for everyone. `withOwnLikes` adds what a visitor likes. */
  liked: sql<boolean>`false`.mapWith(Boolean),
  albums: sql<PhotoDto['albums']>`(
    select json_group_array(json_object('slug', coalesce(slug, id), 'title', title) order by collections.position)
    from collections join collection_photos on collection_id = id
    where photo_id = photos.id and kind = 'album')`.mapWith((json: string) => JSON.parse(json)),
}

export async function findKind(db: Db, id: string) {
  const found = await db
    .select({ kind: collections.kind })
    .from(collections)
    .where(eq(collections.id, id))
    .get()
  return found?.kind
}

const slugColumn = sql<string>`coalesce(${collections.slug}, ${collections.id})`

/** Leaves out what only an admin may see: albums and sections without photos. */
export function asVisitorSees(collection: CollectionDto): CollectionDto | null {
  const { kind, photos: items, sections: parts } = collection
  if (kind === 'album' && !items.length) return null
  const used = new Set(items.map((photo) => photo.sectionId))
  return { ...collection, sections: parts.filter((section) => used.has(section.id)) }
}

/** Finds a collection by its id or by its slug. */
export async function getCollection(db: Db, idOrSlug: string): Promise<CollectionDto | null> {
  const id = sql`(select id from collections where id = ${idOrSlug} or slug = ${idOrSlug} order by id = ${idOrSlug} desc limit 1)`
  const [[collection], parts, items] = await db.batch([
    db.select().from(collections).where(eq(collections.id, id)),
    db
      .select({ id: sections.id, title: sections.title, description: sections.description })
      .from(sections)
      .where(eq(sections.collectionId, id))
      .orderBy(asc(sections.position)),
    db
      .select({ ...photoColumns, sectionId: collectionPhotos.sectionId })
      .from(collectionPhotos)
      .innerJoin(photos, eq(photos.id, collectionPhotos.photoId))
      .leftJoin(sections, eq(sections.id, collectionPhotos.sectionId))
      .where(eq(collectionPhotos.collectionId, id))
      // nothing sorts before every number, so photos without a section come first
      .orderBy(asc(sections.position), asc(collectionPhotos.position)),
  ])
  if (!collection) return null
  const { kind, title, description, slug, coverId } = collection
  return {
    id: collection.id,
    slug: slug ?? collection.id,
    kind,
    title,
    description,
    coverId: items.some((photo) => photo.id === coverId) ? coverId : null,
    sections: parts,
    photos: items,
  }
}

export async function listAlbums(db: Db): Promise<AlbumSummaryDto[]> {
  return db
    .select({
      id: collections.id,
      slug: slugColumn,
      title: collections.title,
      createdAt: collections.createdAt,
      updatedAt: collections.updatedAt,
      coverId: photos.id,
      photoCount: sql<number>`(select count(*) from ${collectionPhotos} where ${collectionPhotos.collectionId} = ${collections.id})`,
    })
    .from(collections)
    .leftJoin(
      photos,
      sql`${photos.id} = (select ${collectionPhotos.photoId} from ${collectionPhotos} left join ${sections} on ${sections.id} = ${collectionPhotos.sectionId} where ${collectionPhotos.collectionId} = ${collections.id} order by ${collectionPhotos.photoId} = ${collections.coverId} desc, ${sections.position}, ${collectionPhotos.position} limit 1)`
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
      .values({
        id,
        kind: 'album',
        slug: candidate,
        title,
        description,
        position,
        createdAt,
        updatedAt: createdAt,
      })
      .onConflictDoNothing({ target: collections.slug })
  )
  return { id, slug, title }
}

export async function updateAlbum(
  db: Db,
  id: string,
  patch: { title?: string; description?: string; coverId?: string }
) {
  const where = and(eq(collections.id, id), eq(collections.kind, 'album'))
  const change = { ...patch, updatedAt: Date.now() }
  return (await db.update(collections).set(change).where(where)).meta.changes > 0
}

const markUpdated = (db: Db, where: SQL) =>
  db.update(collections).set({ updatedAt: Date.now() }).where(where)

export async function updatePhoto(db: Db, id: string, patch: { description: string }) {
  const [result] = await db.batch([
    db.update(photos).set(patch).where(eq(photos.id, id)),
    markUpdated(
      db,
      sql`${collections.id} in (select collection_id from collection_photos where photo_id = ${id})`
    ),
  ])
  return result.meta.changes > 0
}

type NewPhoto = Omit<typeof photos.$inferInsert, 'createdAt'>

const insertPhoto = (db: Db, photo: NewPhoto) =>
  db.insert(photos).values({ ...photo, createdAt: Date.now() })

/** Nothing if the section is gone or belongs to another album. */
const sectionIn = (collectionId: string, sectionId: string | null) =>
  sql`(select id from sections where id = ${sectionId} and collection_id = ${collectionId})`

const appendPhotos = (
  db: Db,
  collectionId: string,
  photoIds: string[],
  sectionId: string | null = null
) =>
  db
    .insert(collectionPhotos)
    .select(
      sql`
        select ${collectionId}, photos.id, ${sectionIn(collectionId, sectionId)}, min(wanted.key) + 1 +
          (select coalesce(max(position), -1) from collection_photos where collection_id = ${collectionId})
        from json_each(${JSON.stringify(photoIds)}) as wanted
        join photos on photos.id = wanted.value
        group by photos.id`
    )
    .onConflictDoNothing()

/** Appends photos to a collection. Photos already in it keep their place. */
export async function addPhotos(
  db: Db,
  collectionId: string,
  photoIds: string[],
  sectionId?: string
) {
  await db.batch([
    appendPhotos(db, collectionId, photoIds, sectionId),
    markUpdated(db, eq(collections.id, collectionId)),
  ])
}

export async function addNewPhoto(
  db: Db,
  collectionId: string,
  photo: NewPhoto,
  sectionId?: string
) {
  await db.batch([
    insertPhoto(db, photo),
    appendPhotos(db, collectionId, [photo.id], sectionId),
    markUpdated(db, eq(collections.id, collectionId)),
  ])
}

/** Numbers the photos of a collection section by section, the given ones first and in this order. */
const arrangePhotos = (db: Db, collectionId: string, photoIds: string[] = []) =>
  db
    .update(collectionPhotos)
    .set({ position: sql`arranged.position` })
    .from(
      sql`(
        select member.photo_id,
          row_number() over (
            order by section.position, wanted.place is null, wanted.place, member.position
          ) - 1 as position
        from collection_photos as member
        left join sections as section on section.id = member.section_id
        left join ${wantedOrder(photoIds)} on wanted.id = member.photo_id
        where member.collection_id = ${collectionId}
      ) as arranged`
    )
    .where(
      and(
        eq(collectionPhotos.collectionId, collectionId),
        sql`${collectionPhotos.photoId} = arranged.photo_id`
      )
    )

const putInSection = (db: Db, collectionId: string, photoIds: string[], sectionId: string | null) =>
  db
    .update(collectionPhotos)
    .set({ sectionId: sectionIn(collectionId, sectionId) })
    .where(
      and(
        eq(collectionPhotos.collectionId, collectionId),
        inArray(collectionPhotos.photoId, listed(photoIds))
      )
    )

/**
 * Puts the given photos in this order. Photos the caller did not know about follow at the end of
 * their section. `move` first puts some of the photos into another section, or into none.
 */
export async function setOrder(
  db: Db,
  collectionId: string,
  photoIds: string[],
  move: { ids: string[]; sectionId: string | null } = { ids: [], sectionId: null }
) {
  await db.batch([
    putInSection(db, collectionId, move.ids, move.sectionId),
    arrangePhotos(db, collectionId, photoIds),
  ])
}

interface Texts {
  title: string
  description: string
}

/** Adds a section at the end of an album, with photos that are in the album already. */
export async function createSection(
  db: Db,
  collectionId: string,
  text: Texts,
  photoIds: string[] = []
) {
  const id = crypto.randomUUID() as string
  const position = sql`(select coalesce(max(position), 0) + 1 from sections where collection_id = ${collectionId})`
  await db.batch([
    // while the photos still have their old sections, to keep them in the order on the page
    arrangePhotos(db, collectionId),
    db.insert(sections).values({ id, collectionId, ...text, position }),
    putInSection(db, collectionId, photoIds, id),
    arrangePhotos(db, collectionId),
    markUpdated(db, eq(collections.id, collectionId)),
  ])
  return id
}

export async function updateSection(db: Db, id: string, text: Texts) {
  const [result] = await db.batch([
    db.update(sections).set(text).where(eq(sections.id, id)),
    markUpdated(db, sql`${collections.id} = (select collection_id from sections where id = ${id})`),
  ])
  return result.meta.changes > 0
}

/** The photos stay in the album, behind the others that have no section. */
export async function deleteSection(db: Db, id: string) {
  const where = eq(sections.id, id)
  const section = await db.select().from(sections).where(where).get()
  if (!section) return false
  await db.batch([arrangePhotos(db, section.collectionId), db.delete(sections).where(where)])
  return true
}

/** Puts rows in the wanted order. Rows the caller did not know about follow at the end. */
const reorder = (db: Db, table: typeof collections | typeof sections, ids: string[], among: SQL) =>
  db.run(sql`
    update ${table} set position = arranged.position
    from (
      select id, row_number() over (order by place is null, place, position) as position
      from (select id, position from ${table} where ${among}) left join ${wantedOrder(ids)} using (id)
    ) as arranged
    where ${table.id} = arranged.id`)

export async function setSectionOrder(db: Db, collectionId: string, ids: string[]) {
  await reorder(db, sections, ids, eq(sections.collectionId, collectionId))
}

export async function setAlbumOrder(db: Db, ids: string[]) {
  await reorder(db, collections, ids, eq(collections.kind, 'album'))
}

/** Photos in some of these collections and in no other. */
const onlyIn = (collectionIds: SQL) =>
  and(
    sql`${photos.id} in (select photo_id from collection_photos where collection_id in ${collectionIds})`,
    sql`not exists (select 1 from collection_photos where photo_id = ${photos.id} and collection_id not in ${collectionIds})`
  )

const onlyInCollection = (collectionId: string, photoIds: string[]) =>
  and(inArray(photos.id, listed(photoIds)), onlyIn(sql`(${collectionId})`))

/** How many photos `removePhotos` would delete for good. */
export const countRemovalLoss = (db: Db, collectionId: string, photoIds: string[]) =>
  db.$count(photos, onlyInCollection(collectionId, photoIds))

/** Returns the ids of photos that no collection uses any more. Their files can go. */
export async function removePhotos(db: Db, collectionId: string, photoIds: string[]) {
  const [unused] = await db.batch([
    db.delete(photos).where(onlyInCollection(collectionId, photoIds)).returning({ id: photos.id }),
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

export async function listFavourites(db: Db, limit = 6): Promise<PhotoDto[]> {
  return db
    .select(photoColumns)
    .from(photos)
    .where(hasLikes)
    .orderBy(mostLiked, desc(photos.createdAt))
    .limit(limit)
}

/** Photos from the albums that are not in the gallery. */
export async function listOutsideGallery(db: Db): Promise<PhotoDto[]> {
  const inKind = (kind: CollectionKind) =>
    sql`${photos.id} in (select photo_id from collection_photos join collections on id = collection_id where kind = ${kind})`
  return db
    .select(photoColumns)
    .from(photos)
    .where(and(inKind('album'), not(inKind('gallery'))))
}

/** Different ones each time. `include` is one that must be there, because a link points to it. */
export function pickRandom(from: PhotoDto[], { include = '', limit = 12 } = {}) {
  return from
    .map((photo) => ({ photo, place: photo.id === include ? -1 : Math.random() }))
    .toSorted((a, b) => a.place - b.place)
    .slice(0, limit)
    .map(({ photo }) => photo)
}

/** Marks what this visitor likes. Their counts are the latest, or an own like could be missing. */
export async function withOwnLikes<T extends PhotoDto>(db: Db, list: T[], visitorId: string) {
  const ids = list.map((photo) => photo.id)
  const rows = await db
    .select({
      id: likes.photoId,
      likes: count(),
      liked: sql<boolean>`max(${likes.visitorId} = ${visitorId})`.mapWith(Boolean),
    })
    .from(likes)
    .where(inArray(likes.photoId, listed(ids)))
    .groupBy(likes.photoId)
  const found = new Map(rows.map((row) => [row.id, row]))
  return list.map((photo): T => {
    const { likes: total = 0, liked = false } = found.get(photo.id) ?? {}
    return { ...photo, likes: total, liked }
  })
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
    listFavourites(db, 5),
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
      .select({ photo: photoColumns, lastLikedAt, newLikes, place })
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
