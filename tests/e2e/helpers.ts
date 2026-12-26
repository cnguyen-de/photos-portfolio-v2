import {
  type APIRequestContext,
  type BrowserContext,
  type Page,
  expect,
  test as base,
} from '@playwright/test'
import sharp from 'sharp'

export const image = (color: string, width = 900, height = 600) =>
  sharp({ create: { width, height, channels: 3, background: color } })
    .jpeg()
    .toBuffer()

export async function login(context: BrowserContext, email = 'admin@example.com') {
  await context.addCookies([{ name: 'fake_google_email', value: email, url: 'http://localhost' }])
  await context.request.get('/auth/google')
}

export async function upload(
  request: APIRequestContext,
  collectionId: string,
  name: string,
  color: string
) {
  const response = await request.post(`/api/admin/collections/${collectionId}/upload`, {
    params: { name },
    headers: { 'content-type': 'application/octet-stream' },
    data: await image(color),
  })
  expect(response.status()).toBe(201)
  return ((await response.json()) as { id: string }).id
}

interface Album {
  id: string
  path: string
  title: string
  photoIds: string[]
}

/** `album` is a fresh album with three photos that belongs to one test. */
export const test = base.extend<{ admin: BrowserContext; album: Album }>({
  admin: async ({ browser }, use) => {
    const context = await browser.newContext()
    await login(context)
    await use(context)
    await context.close()
  },
  album: async ({ admin }, use, info) => {
    const title = `${info.title} ${info.testId}`.slice(0, 190)
    const response = await admin.request.post('/api/admin/collections', { data: { title } })
    expect(response.status()).toBe(201)
    const { id, slug } = (await response.json()) as { id: string; slug: string }
    const photoIds: string[] = []
    for (const color of ['#c0392b', '#27ae60', '#2980b9']) {
      photoIds.push(await upload(admin.request, id, `${color.slice(1)}.jpg`, color))
    }
    await use({ id, path: `/albums/${slug}`, title, photoIds })
    await admin.request.post('/api/admin/collections/delete', { data: { ids: [id] } })
  },
})

const MIN_TARGET = 40

/** No sideways scrolling, no cut-off labels, and every control is large enough to hit. */
export async function expectUsable(page: Page, where: string) {
  // the page is empty until its data has arrived
  await expect(page.locator('#content'), where).not.toBeEmpty()
  const report = await page.evaluate((min) => {
    const visible = (element: Element) => element.checkVisibility({ visibilityProperty: true })
    const controls = [...document.querySelectorAll('button, select, nav a, .btn')].filter(visible)
    return {
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      small: controls
        .map((element) => ({ rect: element.getBoundingClientRect(), html: element.outerHTML }))
        .filter(({ rect }) => rect.width < min || rect.height < min)
        .map(({ html }) => html.slice(0, 120)),
      cut: controls
        .filter((element) => element.scrollWidth > element.clientWidth + 1)
        .map((element) => element.outerHTML.slice(0, 120)),
    }
  }, MIN_TARGET)
  expect(report, where).toEqual({ overflow: 0, small: [], cut: [] })
}

export { expect }
