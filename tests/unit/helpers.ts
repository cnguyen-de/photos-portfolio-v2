import { readdir, readFile } from 'node:fs/promises'
import sharp from 'sharp'
import { afterAll } from 'vitest'
import { getPlatformProxy } from 'wrangler'
import { type Bindings, openDb } from '../../server/utils/db.ts'

const { env, dispose } = await getPlatformProxy<Bindings>({
  configPath: 'wrangler.jsonc',
  envFiles: [],
  persist: false,
})
afterAll(dispose)

const files = (await readdir('drizzle')).filter((name) => name.endsWith('.sql')).toSorted()
const migrations = await Promise.all(files.map((name) => readFile(`drizzle/${name}`, 'utf8')))
const statements = migrations.flatMap((text) => text.split('--> statement-breakpoint'))
const tables = ['admin_reads', 'likes', 'collection_photos', 'sections', 'photos', 'collections']

export const storedFiles = async () =>
  (await env.PHOTOS.list()).objects.map((object) => object.key).toSorted()

/** Empty storage of Cloudflare's own runtime. The tests of one file run one after another. */
export async function testStore() {
  await env.DB.batch(
    [...tables.map((name) => `drop table if exists ${name}`), ...statements].map((text) =>
      env.DB.prepare(text)
    )
  )
  await Promise.all((await storedFiles()).map((key) => env.PHOTOS.delete(key)))
  return { db: openDb(env.DB), bindings: env }
}

export const sharpImage = (width = 60, height = 40) =>
  sharp({ create: { width, height, channels: 3, background: '#4488cc' } }).jpeg()

export const testImage = async () => new Uint8Array(await sharpImage().toBuffer())
