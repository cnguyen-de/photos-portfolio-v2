import type { APIRequestContext } from '@playwright/test'
import { CACHE_SECONDS, CACHED_SITE } from './cachedSite'
import { createAlbum, expect, test, upload } from './helpers'

test.skip(!!process.env.E2E_BASE_URL, 'needs the site with a short cache')
test.use({ baseURL: CACHED_SITE })
test.describe.configure({ mode: 'serial' })

const get = async <T>(from: APIRequestContext, path: string) =>
  (await (await from.get(path)).json()) as T
const titles = async (from: APIRequestContext) =>
  (await get<{ title: string }[]>(from, '/api/albums')).map((album) => album.title)
const soon = { timeout: (CACHE_SECONDS + 3) * 1000 }

test('visitors get changes a little later, an admin at once', async ({ admin, album, request }) => {
  await expect.poll(() => titles(request), soon).toContain(album.title)
  // begin with an answer that is new
  await admin.request.patch(`/api/admin/collections/${album.id}`, { data: { title: 'Second' } })
  await expect.poll(() => titles(request), soon).toContain('Second')

  await admin.request.patch(`/api/admin/collections/${album.id}`, { data: { title: 'Third' } })
  expect(await titles(admin.request)).toContain('Third')
  expect(await titles(request)).toContain('Second')
  await expect.poll(() => titles(request), soon).toContain('Third')
})

test('what only an admin may see never gets into the answers for visitors', async ({
  admin,
  request,
}) => {
  const draft = await createAlbum(admin.request, `Draft ${Date.now()}`)
  const path = `/api/collections/${draft.slug}`
  expect((await admin.request.get(path)).status()).toBe(200)
  expect((await request.get(path)).status()).toBe(404)
  // and "not found" is not kept, so a new album opens as soon as it has a photo
  await upload(admin.request, draft.id, 'first.jpg', '#c0392b')
  expect((await request.get(path)).status()).toBe(200)
})

test('a visitor sees their own like at once', async ({ album, request, playwright }) => {
  const path = `/api/collections/${album.id}`
  const first = async (from: APIRequestContext) =>
    (await get<{ photos: { liked: boolean; likes: number }[] }>(from, path)).photos[0]
  await first(request)
  await request.put(`/api/photos/${album.photoIds[0]}/like`)
  expect(await first(request)).toMatchObject({ liked: true, likes: 1 })

  const other = await playwright.request.newContext({ baseURL: CACHED_SITE })
  expect(await first(other)).toMatchObject({ liked: false })
  await expect.poll(async () => (await first(other))?.likes, soon).toBe(1)
  await request.delete(`/api/photos/${album.photoIds[0]}/like`)
  expect(await first(request)).toMatchObject({ liked: false, likes: 0 })
  await other.dispose()
})
