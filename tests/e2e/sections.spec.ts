import type { Page } from '@playwright/test'
import { createAlbum, dock, expect, expectAccessible, expectUsable, image, test } from './helpers'

const RED = 'c0392b.jpg'
const GREEN = '27ae60.jpg'
const BLUE = '2980b9.jpg'

const section = (page: Page, name: string) => page.getByRole('region', { name, exact: true })
const tile = (page: Page, name: string) =>
  page.locator('figure').filter({ has: page.locator(`button[aria-label="Select ${name}"]`) })

async function sectionAction(page: Page, name: string, action: string) {
  await page.getByRole('button', { name: `Actions for ${name}`, exact: true }).click()
  await page.getByRole('dialog', { name }).getByRole('button', { name: action }).click()
}

/** The album from top to bottom: titles of sections, and the names of the photos below them. */
const outline = (page: Page) =>
  page
    .locator('#content section h2, figure button[aria-label^="Select "]')
    .evaluateAll((all) =>
      all.map((item) => item.getAttribute('aria-label')?.slice(7) ?? item.textContent!.trim())
    )

// dragTo() would scroll before the drag has begun, and then pick up what is under the mouse
const tall = { width: 1280, height: 1800 }

test('an album is divided into sections', async ({ admin, album, page: visitor }) => {
  const page = await admin.newPage()
  await page.setViewportSize(tall)
  await page.goto(album.path)
  await tile(page, GREEN).getByRole('button', { name: 'Select' }).click()
  await tile(page, BLUE).getByRole('button', { name: 'Select' }).last().click()
  await dock(page).getByRole('button', { name: 'Move to section …' }).click()
  // without any section, the first one is made right away
  const dialog = page.getByRole('dialog', { name: 'New section' })
  await dialog.getByRole('textbox', { name: 'Title' }).fill('Spring')
  await dialog.getByRole('textbox', { name: 'Text' }).fill('Everything\nis in bloom')
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(section(page, 'Spring')).toBeVisible()
  await expect.poll(() => outline(page)).toEqual([RED, 'Spring', GREEN, BLUE])
  await expect(dock(page).getByRole('button', { name: 'Clear selection' })).toHaveCount(0)

  await dock(page).getByRole('button', { name: 'New section' }).click()
  await dialog.getByRole('textbox', { name: 'Title' }).fill('Winter')
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(section(page, 'Winter').getByText('only you can see it')).toBeVisible()
  await visitor.goto(album.path)
  await expect(section(visitor, 'Spring')).toContainText('is in bloom')
  await expect(section(visitor, 'Winter')).toHaveCount(0)

  // an empty section takes a photo, and a photo takes others next to it
  let saved = page.waitForResponse('**/order')
  await tile(page, BLUE).dragTo(section(page, 'Winter'))
  await saved
  await expect.poll(() => outline(page)).toEqual([RED, 'Spring', GREEN, 'Winter', BLUE])
  saved = page.waitForResponse('**/order')
  await tile(page, RED).dragTo(tile(page, BLUE))
  await saved
  await expect.poll(() => outline(page)).toEqual(['Spring', GREEN, 'Winter', BLUE, RED])

  await page.getByRole('button', { name: `Actions for ${RED}` }).click()
  const menu = page.getByRole('dialog', { name: RED })
  await expect(menu.getByText('Place 2 of 2')).toBeVisible()
  await menu.getByRole('button', { name: 'Move earlier' }).click()
  await expect(menu.getByText('Place 1 of 2')).toBeVisible()
  await expect(menu.getByRole('button', { name: 'Move earlier' })).toBeDisabled()
  await menu.getByRole('button', { name: 'Move to section …' }).click()
  const chooser = page.getByRole('dialog', { name: 'Move to section …' })
  await expect(chooser.getByRole('button', { name: 'Winter' })).toBeDisabled()
  await chooser.getByRole('button', { name: 'Spring' }).click()
  await expect(page.getByText('Moved to Spring')).toBeVisible()

  await page.getByRole('button', { name: 'Actions for Winter' }).click()
  const sheet = page.getByRole('dialog', { name: 'Winter' })
  await sheet.getByRole('button', { name: 'Move section up' }).click()
  await expect(sheet.getByRole('button', { name: 'Move section up' })).toBeDisabled()
  await page.keyboard.press('Escape')
  await expect(sheet).toHaveCount(0)
  await page.waitForLoadState('networkidle')
  await page.reload()
  await section(page, 'Winter').waitFor()
  const order = ['Winter', BLUE, 'Spring', GREEN, RED]
  await expect.poll(() => outline(page)).toEqual(order)

  // visitors get the same order on the page and in the viewer
  await visitor.reload()
  await section(visitor, 'Spring').getByRole('button', { name: 'Open photo 2' }).click()
  await expect(visitor.getByRole('dialog')).toHaveAccessibleName('Photo 2')
  await expect(visitor).toHaveURL(`${album.path}?photo=${album.photoIds[1]}`)
  await visitor.goto('/albums')
  const cover = visitor.locator(`a[href="${album.path}"] img`)
  await expect(cover).toHaveAttribute('data-cover', album.photoIds[2]!)

  await sectionAction(page, 'Spring', 'Edit title and text')
  await page.getByRole('textbox', { name: 'Title' }).fill('Early spring')
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(section(page, 'Early spring')).toContainText('is in bloom')

  await sectionAction(page, 'Early spring', 'Delete section')
  await page.getByRole('dialog').getByRole('button', { name: 'Delete' }).click()
  await expect(page.getByText('Section deleted')).toBeVisible()
  await expect.poll(() => outline(page)).toEqual([GREEN, RED, 'Winter', BLUE])
  await page.reload()
  await section(page, 'Winter').waitFor()
  await expect.poll(() => outline(page)).toEqual([GREEN, RED, 'Winter', BLUE])
})

test('photos are added straight to a section', async ({ admin, album }) => {
  const { id, slug } = await createAlbum(admin.request, `Divided ${album.id}`)
  for (const title of ['Autumn', 'Winter']) {
    await admin.request.post(`/api/admin/collections/${id}/sections`, { data: { title } })
  }
  const page = await admin.newPage()
  await page.goto(`/albums/${slug}`)
  const choosing = page.waitForEvent('filechooser')
  await section(page, 'Autumn').getByRole('button', { name: 'Add the first photos' }).click()
  const file = { name: 'leaf.jpg', mimeType: 'image/jpeg', buffer: await image('#e67e22') }
  await (await choosing).setFiles(file)
  await expect(tile(page, 'leaf.jpg')).toBeVisible()

  await sectionAction(page, 'Autumn', 'Choose from albums')
  const dialog = page.getByRole('dialog', { name: 'Choose from albums' })
  await dialog.getByRole('button', { name: album.title }).click()
  await dialog.getByRole('button', { name: `Select ${GREEN}` }).click()
  await dialog.getByRole('button', { name: 'Add', exact: true }).click()
  await expect.poll(() => outline(page)).toEqual(['Autumn', 'leaf.jpg', GREEN, 'Winter'])
  await admin.request.post('/api/admin/collections/delete', { data: { ids: [id] } })
})

test('a failed move between sections is undone', async ({ admin, album }) => {
  await admin.request.post(`/api/admin/collections/${album.id}/sections`, {
    data: { title: 'Summer', ids: [album.photoIds[2]] },
  })
  const page = await admin.newPage()
  await page.setViewportSize(tall)
  await page.goto(album.path)
  await section(page, 'Summer').waitFor()
  await page.route('**/order', (route) => route.fulfill({ status: 500 }))
  await tile(page, RED).dragTo(tile(page, BLUE))
  await expect(page.getByText('Something went wrong').first()).toBeVisible()
  await expect.poll(() => outline(page)).toEqual([RED, GREEN, 'Summer', BLUE])
})

test('sections fit on small screens and pass the accessibility checks', async ({
  admin,
  album,
}) => {
  const description = 'Mild days and the first flowers around the lake.'
  for (const title of ['Spring around the lake', 'Winter']) {
    const data = { title, description, ids: title === 'Winter' ? [] : [album.photoIds[1]] }
    await admin.request.post(`/api/admin/collections/${album.id}/sections`, { data })
  }
  await admin.request.patch(`/api/admin/photos/${album.photoIds[1]}`, {
    data: { description: `${description}\n`.repeat(12) },
  })
  const page = await admin.newPage()
  for (const viewport of [
    { width: 1280, height: 800 },
    { width: 320, height: 256 },
  ]) {
    await page.setViewportSize(viewport)
    for (const lang of ['de', 'vi', 'en']) {
      await admin.addCookies([{ name: 'language', value: lang, url: 'http://localhost' }])
      await page.goto(album.path)
      await section(page, 'Winter').waitFor()
      await expectUsable(page, `${lang} sections at ${viewport.width}px`)
    }
    await page.getByRole('button', { name: 'Actions for Winter' }).click()
    await expect(page.getByRole('dialog').getByRole('button').last()).toBeVisible()
    await expectUsable(page, 'section menu')
    await page.keyboard.press('Escape')
    await page.goto(`${album.path}?photo=${album.photoIds[1]}`)
    const viewer = page.getByRole('dialog')
    await expect(viewer).toHaveAccessibleName('Photo 3')
    expect((await viewer.getByRole('img').boundingBox())!.height).toBeGreaterThan(80)
    for (const path of [album.path, `${album.path}?photo=${album.photoIds[1]}`]) {
      await page.goto(path)
      await section(page, 'Winter').waitFor({ state: 'attached' })
      await page.waitForLoadState('networkidle')
      await expectAccessible(page, path)
    }
  }
})

test('a section is shared with its own link', async ({ admin, album, page: visitor }) => {
  const sections: string[] = []
  for (const [i, title] of ['Spring', 'Winter'].entries()) {
    const url = `/api/admin/collections/${album.id}/sections`
    const data = { title, ids: [album.photoIds[i + 1]] }
    const response = await admin.request.post(url, { data })
    sections.push(((await response.json()) as { id: string }).id)
  }
  await visitor.setViewportSize({ width: 390, height: 600 })
  await visitor.context().grantPermissions(['clipboard-read', 'clipboard-write'])
  await visitor.goto(album.path)
  await visitor.getByRole('button', { name: 'Share Winter' }).click()
  await expect(visitor.getByText('Link copied')).toBeVisible()
  const link = await visitor.evaluate(() => navigator.clipboard.readText())
  expect(link).toBe(new URL(`${album.path}#winter`, visitor.url()).href)

  const top = async () => Math.round((await section(visitor, 'Winter').boundingBox())!.y)
  const atTop = async () => {
    await expect.poll(top).toBeGreaterThanOrEqual(0)
    await expect.poll(top).toBeLessThan(200)
  }
  await visitor.goto('about:blank')
  await visitor.goto(link)
  await atTop()

  // looking at a photo and closing it leaves the page where it was
  await visitor.mouse.wheel(0, 150)
  const before = await expect.poll(top).toBeLessThan(60).then(top)
  // click() would scroll on its own
  await section(visitor, 'Winter')
    .getByRole('button', { name: 'Open photo 3' })
    .dispatchEvent('click')
  await expect(visitor.getByRole('dialog')).toBeVisible()
  await visitor.keyboard.press('Escape')
  await expect(visitor.getByRole('dialog')).toHaveCount(0)
  await expect(visitor).toHaveURL(link)
  expect(await top()).toBe(before)

  // links with the id of the album or of the section work too
  for (const [old, now] of [
    [`/albums/${album.id}#winter`, link],
    [`${album.path}#section-${sections[1]}`, `${album.path}#section-${sections[1]}`],
  ] as const) {
    await visitor.goto('about:blank')
    await visitor.goto(old)
    await expect(visitor).toHaveURL(now)
    await atTop()
  }
})
