import { expect, test } from './helpers'

test('a visitor likes a photo without an account and it is remembered', async ({
  page,
  context,
  browser,
  album,
}) => {
  await page.goto(`/albums/${album.id}`)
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
  await other.goto(`/albums/${album.id}`)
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
  await page.goto(`/albums/${album.id}`)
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
  await expect(page).toHaveURL(`/albums/${album.id}?photo=${album.photoIds[1]}`)
  await page.keyboard.press('Escape')
  await expect(viewer).toHaveCount(0)
  await expect(page).toHaveURL(`/albums/${album.id}`)
  await page.goBack()
  await expect(page).toHaveURL('/albums')
})

test('a shared photo link opens the viewer', async ({ page, album }) => {
  await page.goto(`/albums/${album.id}?photo=${album.photoIds[2]}`)
  const viewer = page.getByRole('dialog')
  await expect(viewer).toHaveAccessibleName('Photo 3')
  const photo = viewer.getByRole('img', { name: 'Photo 3' })
  await expect
    .poll(() => photo.evaluate((element: HTMLImageElement) => element.naturalWidth))
    .toBeGreaterThan(0)
  await viewer.getByRole('button', { name: 'Close' }).click()
  await expect(page).toHaveURL(`/albums/${album.id}`)
})

test('two quick likes on a first visit both belong to the visitor', async ({ page, album }) => {
  await page.goto(`/albums/${album.id}`)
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
