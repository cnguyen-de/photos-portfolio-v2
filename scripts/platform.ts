import { mkdir, writeFile } from 'node:fs/promises'
import { getPlatformProxy, unstable_readConfig } from 'wrangler'
import type { Bindings } from '../server/utils/db.ts'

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
  await writeFile('.wrangler/remote.json', JSON.stringify(config))
  return '.wrangler/remote.json'
}

/** Database, photo files and image service: those of this machine, or those of the real site. */
export async function openPlatform(remote: boolean) {
  const configPath = remote ? await writeRemoteConfig() : 'wrangler.jsonc'
  const { env, dispose } = await getPlatformProxy<Bindings>({ configPath })
  // The storage on this machine hangs when several photos arrive at once.
  return { env, dispose, parallel: remote ? 6 : 1 }
}
