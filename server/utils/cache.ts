import type { H3Event } from 'h3'

interface Entry<T = unknown> {
  at: number
  data: T
}

/** Where answers are kept besides the memory of this Worker. */
export interface Store {
  read: (key: string) => Promise<Entry | undefined>
  write: (key: string, entry: Entry) => void
}

/** How long an old answer is kept, for when there is no new one. */
const KEEP_SECONDS = 24 * 60 * 60
/** After this long a request that is fetching a new answer is taken for lost. */
const PATIENCE = 10_000

const memory = new Map<string, Entry>()
const loading = new Map<string, number>()

/**
 * Loads an answer at most once per `maxAge`. While one request does that, and if it fails, the others
 * get the old answer, so neither a flood of requests nor a used-up database takes the pages down.
 */
export async function remember<T>(
  key: string,
  maxAge: number,
  store: Store,
  load: () => Promise<T | null>
): Promise<T | null> {
  const isFresh = (entry?: Entry) => !!entry && Date.now() - entry.at < maxAge
  let entry = memory.get(key)
  if (!isFresh(entry)) {
    const stored = await store.read(key)
    if (stored && stored.at > (entry?.at ?? 0)) memory.set(key, (entry = stored))
  }
  const isLoading = Date.now() - (loading.get(key) ?? 0) < PATIENCE
  if (entry && (isFresh(entry) || isLoading)) return entry.data as T

  loading.set(key, Date.now())
  try {
    const data = await load()
    if (data === null) {
      memory.delete(key)
    } else {
      const fresh = { at: Date.now(), data }
      memory.set(key, fresh)
      store.write(key, fresh)
    }
    return data
  } catch (error) {
    if (!entry) throw error
    console.error('Kept an old answer', error)
    return entry.data as T
  } finally {
    loading.delete(key)
  }
}

/** The cache of the Cloudflare location that answers. On workers.dev it keeps nothing. */
function locationCache(event: H3Event): Store {
  const cache = (caches as unknown as { default: Cache }).default
  const { buildId } = useRuntimeConfig(event).app as { buildId?: string }
  const address = (key: string) =>
    new URL(`/__cache/${buildId}/${key}`, getRequestURL(event).origin).href
  return {
    read: async (key) => (await cache.match(address(key)))?.json(),
    write: (key, entry) => {
      const headers = { 'cache-control': `max-age=${KEEP_SECONDS}` }
      event.waitUntil(cache.put(address(key), Response.json(entry, { headers })))
    },
  }
}

/** For what is the same for all visitors. An admin must not get it, but always the latest. */
export async function forVisitors<T>(event: H3Event, key: string, load: () => Promise<T | null>) {
  const maxAge = useRuntimeConfig(event).cacheSeconds * 1000
  return maxAge ? remember(key, maxAge, locationCache(event), load) : load()
}
