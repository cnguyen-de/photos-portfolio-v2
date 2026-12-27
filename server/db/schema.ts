import { index, integer, primaryKey, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'

export const photos = sqliteTable(
  'photos',
  {
    id: text('id').primaryKey(),
    name: text('name').notNull(),
    width: integer('width').notNull(),
    height: integer('height').notNull(),
    description: text('description').notNull().default(''),
    /** v1 Firebase Storage object path. Lets the importer skip photos it already has. */
    legacyPath: text('legacy_path'),
    createdAt: integer('created_at').notNull(),
  },
  (t) => [uniqueIndex('photos_legacy_path').on(t.legacyPath)]
)

/** The homepage, the gallery and every album are all ordered lists of photos. */
export const collections = sqliteTable(
  'collections',
  {
    id: text('id').primaryKey(),
    kind: text('kind', { enum: ['homepage', 'gallery', 'album'] }).notNull(),
    /** The readable part of the address. It stays when the title changes, so links keep working. */
    slug: text('slug'),
    title: text('title').notNull(),
    description: text('description').notNull().default(''),
    /** The chosen cover. Without one, or once it has left the album, the first photo is the cover. */
    coverId: text('cover_id').references(() => photos.id, { onDelete: 'set null' }),
    /** Place in the list of albums. */
    position: integer('position').notNull().default(0),
    createdAt: integer('created_at').notNull(),
    /** When photos were last added, or its texts or cover last changed. A new order does not count. */
    updatedAt: integer('updated_at').notNull().default(0),
  },
  (t) => [uniqueIndex('collections_slug').on(t.slug)]
)

/** Parts of an album, each with its own title and text. */
export const sections = sqliteTable(
  'sections',
  {
    id: text('id').primaryKey(),
    collectionId: text('collection_id')
      .notNull()
      .references(() => collections.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    description: text('description').notNull().default(''),
    /** Place in the album. */
    position: integer('position').notNull(),
  },
  (t) => [index('sections_collection').on(t.collectionId)]
)

export const collectionPhotos = sqliteTable(
  'collection_photos',
  {
    collectionId: text('collection_id')
      .notNull()
      .references(() => collections.id, { onDelete: 'cascade' }),
    photoId: text('photo_id')
      .notNull()
      .references(() => photos.id, { onDelete: 'cascade' }),
    /** Photos without a section come before all sections. */
    sectionId: text('section_id').references(() => sections.id, { onDelete: 'set null' }),
    /** Place within the section. */
    position: integer('position').notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.collectionId, t.photoId] }),
    index('collection_photos_photo').on(t.photoId),
    index('collection_photos_section').on(t.sectionId),
  ]
)

export const likes = sqliteTable(
  'likes',
  {
    photoId: text('photo_id')
      .notNull()
      .references(() => photos.id, { onDelete: 'cascade' }),
    visitorId: text('visitor_id').notNull(),
    createdAt: integer('created_at').notNull(),
  },
  (t) => [primaryKey({ columns: [t.photoId, t.visitorId] })]
)

/** Up to when each admin has seen the new likes. */
export const adminReads = sqliteTable('admin_reads', {
  email: text('email').primaryKey(),
  seenAt: integer('seen_at').notNull(),
})
