import { createAlbum, deleteAlbums, expect, login, test } from './helpers'

test('visitors get no editing tools and cannot use the admin API', async ({ page, request }) => {
  await page.goto('/photos-manager/albums')
  await expect(page).toHaveURL('/albums')
  await expect(page.getByRole('toolbar')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Back to editing' })).toHaveCount(0)
  const calls = [
    request.post('/api/admin/collections', { data: { title: 'x' } }),
    request.post('/api/admin/collections/delete', { data: { ids: ['x'] } }),
    request.post('/api/admin/collections/gallery/upload?name=x', { data: 'x' }),
    request.post('/api/admin/collections/gallery/remove', { data: { ids: ['x'] } }),
    request.post('/api/admin/collections/gallery/remove-impact', { data: { ids: ['x'] } }),
    request.post('/api/admin/collections/gallery/order', { data: { ids: ['x'] } }),
    request.post('/api/admin/photos/delete', { data: { ids: ['x'] } }),
    request.get('/api/admin/photos/x'),
    request.get('/api/admin/photos/x/original'),
    request.get('/api/admin/stats'),
    request.get('/api/admin/likes'),
    request.post('/api/admin/likes/seen', { data: { until: 1 } }),
    request.post('/api/admin/collections/order', { data: { ids: ['x'] } }),
    request.post('/api/admin/collections/delete-impact', { data: { ids: ['x'] } }),
    request.post('/API/admin/collections', { data: { title: 'x' } }),
  ]
  for (const response of await Promise.all(calls)) {
    expect([401, 404, 405], response.url()).toContain(response.status())
  }
})

test('a Google account that is not on the list is turned away', async ({ page, context }) => {
  await login(context, 'eve@example.com')
  await page.goto('/auth/google')
  await expect(page.getByRole('alert')).toHaveText('This Google account may not manage photos.')
  expect((await context.request.get('/api/admin/stats')).status()).toBe(401)
})

test('an admin logs in with Google and logs out', async ({ page, context }) => {
  await context.addCookies([
    { name: 'fake_google_email', value: 'admin@example.com', url: 'http://localhost' },
  ])
  await page.goto('/login')
  await page.getByRole('link', { name: 'Login with Google' }).click()
  await expect(page).toHaveURL('/')
  await expect(page.getByRole('toolbar', { name: 'Editing tools' })).toBeVisible()
  await page.getByRole('contentinfo').getByRole('link', { name: 'My area' }).click()
  await expect(page.getByRole('heading', { name: 'Hello, Test Admin' })).toBeVisible()
  await expect(page.getByText('Likes in the last 7 days')).toBeVisible()
  await page.getByRole('link', { name: 'Edit slideshow' }).click()
  await expect(page.getByRole('heading', { name: 'Edit slideshow' })).toBeVisible()
  await expect(page).toHaveURL('/')
  await page.goto('/login')
  await page.getByRole('button', { name: 'New album' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click()
  await page.getByRole('button', { name: 'Logout' }).click()
  await expect(page.getByText("You're not logged in")).toBeVisible()
  await page.goto('/albums')
  await expect(page.getByRole('toolbar')).toHaveCount(0)
})

test('only an admin gets albums and sections without photos', async ({ admin, album, request }) => {
  const empty = await createAlbum(admin.request, `Draft ${album.id}`)
  const sections = `/api/admin/collections/${album.id}/sections`
  expect((await admin.request.post(sections, { data: { title: 'Later' } })).status()).toBe(201)

  const seen = async (from: typeof request) => {
    const albums: { id: string }[] = await (await from.get('/api/albums')).json()
    const full = await (await from.get(`/api/collections/${album.id}`)).json()
    return {
      listed: albums.some(({ id }) => id === empty.id),
      byId: (await from.get(`/api/collections/${empty.id}`)).status(),
      bySlug: (await from.get(`/api/collections/${empty.slug}`)).status(),
      sections: full.sections.length,
    }
  }
  expect(await seen(request)).toEqual({ listed: false, byId: 404, bySlug: 404, sections: 0 })
  expect(await seen(admin.request)).toEqual({ listed: true, byId: 200, bySlug: 200, sections: 1 })
  expect((await request.get('/api/collections/homepage')).status()).toBe(200)
  await deleteAlbums(admin.request, [empty.id])
})
