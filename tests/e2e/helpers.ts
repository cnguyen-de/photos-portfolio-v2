import AxeBuilder from '@axe-core/playwright'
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

export async function createAlbum(request: APIRequestContext, title: string) {
  const response = await request.post('/api/admin/collections', { data: { title } })
  expect(response.status()).toBe(201)
  return (await response.json()) as { id: string; slug: string }
}

export const deleteAlbums = (request: APIRequestContext, ids: string[]) =>
  request.post('/api/admin/collections/delete', { data: { ids } })

/** The bar with the editing tools at the bottom of a page. */
export const dock = (page: Page) => page.getByRole('toolbar', { name: 'Editing tools' })

/** A photo as it arrives when it is dragged in from a folder. */
export async function draggedPhoto(page: Page, name: string, color: string) {
  const content = [...(await image(color))]
  return page.evaluateHandle(
    (file) => {
      const transfer = new DataTransfer()
      const bytes = new Uint8Array(file.content)
      transfer.items.add(new File([bytes], file.name, { type: 'image/jpeg' }))
      return transfer
    },
    { name, content }
  )
}

interface Album {
  id: string
  path: string
  title: string
  photoIds: string[]
}

/** Fails the test if a page loads something that the content security policy does not allow. */
async function withPolicyCheck(context: BrowserContext, use: (context: BrowserContext) => unknown) {
  const blocked: string[] = []
  context.on('console', (message) => {
    if (message.text().includes('Content Security Policy')) blocked.push(message.text())
  })
  await use(context)
  expect(blocked).toEqual([])
}

/** `album` is a fresh album with three photos that belongs to one test. */
export const test = base.extend<{ admin: BrowserContext; album: Album }>({
  context: ({ context }, use) => withPolicyCheck(context, use),
  admin: async ({ browser }, use) => {
    const context = await browser.newContext()
    await login(context)
    await withPolicyCheck(context, use)
    await context.close()
  },
  album: async ({ admin }, use, info) => {
    const title = `${info.title} ${info.testId}`.slice(0, 190)
    const { id, slug } = await createAlbum(admin.request, title)
    const photoIds: string[] = []
    for (const color of ['#c0392b', '#27ae60', '#2980b9']) {
      photoIds.push(await upload(admin.request, id, `${color.slice(1)}.jpg`, color))
    }
    await use({ id, path: `/albums/${slug}`, title, photoIds })
    await deleteAlbums(admin.request, [id])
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

export async function expectAccessible(page: Page, where: string) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
    .analyze()
  const found = violations.flatMap((item) =>
    item.nodes.map((node) => `${item.id}: ${node.html.slice(0, 140)}`)
  )
  expect(found, where).toEqual([])
}

export { expect }
