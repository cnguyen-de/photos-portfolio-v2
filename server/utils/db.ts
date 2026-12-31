import type { D1Database, ImagesBinding, R2Bucket, RateLimit } from '@cloudflare/workers-types'
import { drizzle } from 'drizzle-orm/d1'
import type { H3Event } from 'h3'

/** What wrangler.jsonc binds to the Worker. */
export interface Bindings {
  DB: D1Database
  PHOTOS: R2Bucket
  IMAGES: ImagesBinding
  LIKE_LIMIT: RateLimit
  PHOTO_LIKE_LIMIT: RateLimit
}

export type Db = ReturnType<typeof openDb>

export const openDb = (database: D1Database) => drizzle(database)

export const useBindings = (event: H3Event) => event.context.cloudflare.env as unknown as Bindings

export const useDb = (event: H3Event) => openDb(useBindings(event).DB)
