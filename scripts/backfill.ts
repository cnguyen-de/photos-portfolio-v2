/**
 * Gives photos and albums from before migration 0002 what newer ones get right away: the blurred
 * preview and the readable address. It can run again and only adds what is missing.
 *
 *   node scripts/backfill.ts            # this machine
 *   node scripts/backfill.ts --remote   # the real site
 */
import { parseArgs } from 'node:util'
import { eq, isNull } from 'drizzle-orm'
import { photos } from '../server/db/schema.ts'
import { addMissingSlugs } from '../server/utils/catalog.ts'
import { type Bindings, openDb } from '../server/utils/db.ts'
import { makePreview, photoKey } from '../server/utils/storage.ts'
import { openPlatform } from './platform.ts'

export async function backfill(
  { DB, PHOTOS, IMAGES }: Pick<Bindings, 'DB' | 'PHOTOS' | 'IMAGES'>,
  parallel = 1
) {
  const db = openDb(DB)
  const slugs = await addMissingSlugs(db)
  const queue = await db.select({ id: photos.id }).from(photos).where(isNull(photos.preview))
  let previews = 0
  const work = async () => {
    for (let photo = queue.shift(); photo; photo = queue.shift()) {
      const file = await PHOTOS.get(photoKey(photo.id, 'sm'))
      if (!file) continue
      const preview = await makePreview(IMAGES, new Uint8Array(await file.arrayBuffer()))
      await db.update(photos).set({ preview }).where(eq(photos.id, photo.id))
      previews++
    }
  }
  await Promise.all(Array.from({ length: parallel }, work))
  return { slugs, previews }
}

if (import.meta.main) {
  const { values } = parseArgs({ options: { remote: { type: 'boolean', default: false } } })
  const { env, dispose, parallel } = await openPlatform(values.remote)
  try {
    const { slugs, previews } = await backfill(env, parallel)
    console.log(`${slugs} album addresses and ${previews} previews added`)
  } finally {
    await dispose()
  }
}
