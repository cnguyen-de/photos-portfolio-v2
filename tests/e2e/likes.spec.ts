import { expect, test } from './helpers'

test('a visitor likes a photo without an account and it is remembered', async ({
  page,
  context,
  browser,
  album,
}) => {
  await page.goto(album.path)
  expect((await context.cookies()).some((cookie) => cookie.name === 'visitor')).toBe(false)
  const like = page.getByRole('button', { name: 'Like this photo' }).first()
  await expect(like).toHaveText('0')
  const saved = page.waitForResponse('**/like')
  await like.click()
  await saved
  const liked = page.getByRole('button', { name: 'Remove your like' })
  await expect(liked).toHaveText('1')
  await page.reload()
  await expect(liked).toHaveCount(1)
  await expect(liked).toHaveText('1')

  const other = await (await browser.newContext()).newPage()
  await other.goto(album.path)
  const otherLike = other.getByRole('button', { name: 'Like this photo' })
  await expect(otherLike).toHaveCount(3)
  await expect(otherLike.first()).toHaveText('1')
  const otherSaved = other.waitForResponse('**/like')
  await otherLike.first().click()
  await otherSaved
  await expect(other.getByRole('button', { name: 'Remove your like' })).toHaveText('2')
  await other.context().close()

  await page.reload()
  await expect(liked).toHaveText('2')
  await liked.click()
  await expect(page.getByRole('button', { name: 'Like this photo' })).toHaveCount(3)
  await expect(page.getByRole('button', { name: 'Like this photo' }).first()).toHaveText('1')
})

test('a failed like is undone and explained', async ({ page, album }) => {
  await page.goto(album.path)
  await page.route('**/like', (route) => route.fulfill({ status: 500 }))
  await page.getByRole('button', { name: 'Like this photo' }).first().click()
  await expect(page.getByText('Your like could not be saved.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Like this photo' }).first()).toHaveText('0')
})

test('the viewer likes, navigates, shares its URL and closes', async ({ page, album }) => {
  await page.goto('/albums')
  await page.getByRole('link', { name: album.title }).click()
  await page.getByRole('button', { name: 'Open photo 1' }).click()
  const viewer = page.getByRole('dialog')
  await expect(viewer).toHaveAccessibleName('Photo 1')
  await page.keyboard.press('ArrowLeft')
  await expect(viewer).toHaveAccessibleName('Photo 1')
  await page.keyboard.press('ArrowRight')
  await expect(viewer).toHaveAccessibleName('Photo 2')
  await viewer.getByRole('button', { name: 'Like this photo' }).click()
  await expect(viewer.getByRole('button', { name: 'Remove your like' })).toContainText('1')
  await viewer.getByRole('img', { name: 'Photo 2' }).click({ position: { x: 5, y: 100 } })
  await expect(viewer).toHaveAccessibleName('Photo 1')
  await page.keyboard.press('ArrowRight')
  await expect(page).toHaveURL(`${album.path}?photo=${album.photoIds[1]}`)
  await page.keyboard.press('Escape')
  await expect(viewer).toHaveCount(0)
  await expect(page).toHaveURL(album.path)
  await page.goBack()
  await expect(page).toHaveURL('/albums')
})

test.describe('on a touch screen', () => {
  test.use({ hasTouch: true })
  test('only swiping the photo turns the page', async ({ page, album }) => {
    await page.goto(`${album.path}?photo=${album.photoIds[0]}`)
    const viewer = page.getByRole('dialog')
    const swipe = (selector: string) =>
      viewer.locator(selector).evaluate((element) => {
        const fire = (type: string, clientX: number) => {
          const touch = new Touch({ identifier: 1, target: element, clientX, clientY: 300 })
          const touches = type === 'touchstart' ? [touch] : []
          element.dispatchEvent(
            new TouchEvent(type, { bubbles: true, touches, changedTouches: [touch] })
          )
        }
        fire('touchstart', 400)
        fire('touchend', 200)
      })
    await swipe('button[aria-current=true] img')
    await expect(viewer).toHaveAccessibleName('Photo 1')
    await swipe('img[alt="Photo 1"]')
    await expect(viewer).toHaveAccessibleName('Photo 2')
  })
})

test('an album is shared with its own link', async ({ page, album }) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.goto(`${album.path}?from=somewhere`)
  await page.getByRole('button', { name: 'Share album' }).click()
  await expect(page.getByText('Link copied')).toBeVisible()
  const link = await page.evaluate(() => navigator.clipboard.readText())
  expect(link).toBe(new URL(album.path, page.url()).href)

  // phones and tablets open their own share sheet
  await page.addInitScript(() => {
    navigator.share = async (data) => void (document.title = `shared ${data?.url}`)
    const matchMedia = window.matchMedia.bind(window)
    window.matchMedia = (query) => matchMedia(query === '(pointer: coarse)' ? 'all' : query)
  })
  await page.reload()
  await page.getByRole('button', { name: 'Share album' }).click()
  await expect(page).toHaveTitle(`shared ${link}`)
  await page.goto('/gallery')
  await expect(
    page.getByRole('button', { name: /^Open photo|photos one by one/ }).first()
  ).toBeVisible()
  await expect(page.getByRole('button', { name: 'Share album' })).toHaveCount(0)
})

test('a shared photo link opens the viewer', async ({ page, album }) => {
  await page.goto(`${album.path}?photo=${album.photoIds[2]}`)
  const viewer = page.getByRole('dialog')
  await expect(viewer).toHaveAccessibleName('Photo 3')
  const photo = viewer.getByRole('img', { name: 'Photo 3' })
  await expect
    .poll(() => photo.evaluate((element: HTMLImageElement) => element.naturalWidth))
    .toBeGreaterThan(0)
  await viewer.getByRole('button', { name: 'Close' }).click()
  await expect(page).toHaveURL(album.path)
})

test('two quick likes on a first visit both belong to the visitor', async ({ page, album }) => {
  await page.goto(album.path)
  await page.route('**/like', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 200))
    await route.continue()
  })
  const like = page.getByRole('button', { name: 'Like this photo' })
  await like.first().click()
  await like.first().click()
  await expect(like).toHaveCount(1)
  await page.waitForLoadState('networkidle')
  await page.reload()
  await expect(page.getByRole('button', { name: 'Remove your like' })).toHaveCount(2)
})

test('a link with the old id leads to the readable address', async ({ page, album }) => {
  await page.goto(`/albums/${album.id}?photo=${album.photoIds[0]}`)
  await expect(page).toHaveURL(`${album.path}?photo=${album.photoIds[0]}`)
  await expect(page.getByRole('dialog')).toHaveAccessibleName('Photo 1')
})

test('the gallery shows random photos and links their album', async ({ page, album }) => {
  // a link to a photo that is not in the gallery makes sure that it is among the random ones
  await page.goto(`/gallery?photo=${album.photoIds[1]}`)
  const viewer = page.getByRole('dialog')
  await expect(viewer.getByRole('link', { name: album.title })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(viewer).toHaveCount(0)

  const photos = page.locator('section figure')
  const shown = () =>
    photos.locator('img').evaluateAll((all) => all.map((img) => img.getAttribute('data-photo')))
  const before = await shown()
  expect(before).toContain(album.photoIds[1])
  await photos
    .filter({ has: page.locator(`[data-photo="${album.photoIds[1]}"]`) })
    .getByRole('link', { name: album.title })
    .click()
  await expect(page).toHaveURL(album.path)
  await page.goBack()
  await expect(page).toHaveURL('/gallery')
  await expect.poll(shown).toEqual(before)

  const other = page.waitForResponse('**/api/random')
  await page.getByRole('button', { name: 'Show other photos' }).click()
  expect((await other).status()).toBe(200)
})

test('made-up visitors cannot push up the likes of a photo', async ({ playwright, album }) => {
  const url = `/api/photos/${album.photoIds[0]}/like`
  const statuses: number[] = []
  for (let i = 0; i < 6; i++) {
    const { baseURL } = test.info().project.use
    const stranger = await playwright.request.newContext({ baseURL })
    statuses.push((await stranger.put(url)).status())
    await stranger.dispose()
  }
  expect(statuses).toEqual([200, 200, 200, 200, 200, 429])
})
