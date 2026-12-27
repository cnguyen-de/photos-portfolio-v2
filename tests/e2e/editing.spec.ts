import type { Page, Route } from '@playwright/test'
import { expect, expectUsable, image, test, upload } from './helpers'

const dock = (page: Page) => page.getByRole('toolbar', { name: 'Editing tools' })
async function names(page: Page) {
  const tiles = page.getByRole('button', { name: /^Select / })
  await tiles.first().waitFor()
  return tiles.evaluateAll((all) => all.map((tile) => tile.getAttribute('aria-label')!.slice(7)))
}

/**
 * The list of albums without those of other tests. A page saves the order of all albums it knows, so
 * two tests that move albums at the same time would undo each other's moves.
 */
async function ownAlbums(route: Route, ids: string[]) {
  const albums = (await (await route.fetch()).json()) as { id: string }[]
  return albums.filter((album) => ids.includes(album.id))
}

async function dockMenu(page: Page, action: string) {
  await dock(page).getByRole('button', { name: 'More' }).click()
  await page.getByRole('dialog').getByRole('button', { name: action }).click()
}

async function photoAction(page: Page, name: string, action: string) {
  // the viewer, when open, comes after the grid it covers
  await page
    .getByRole('button', { name: `Actions for ${name}` })
    .last()
    .click()
  await page.getByRole('dialog', { name }).getByRole('button', { name: action }).click()
}

test('an album goes from empty to published to deleted', async ({ admin, page: visitor }) => {
  const title = `Hồ Tây ${Date.now()}`
  const page = await admin.newPage()
  await page.goto('/albums')
  await dock(page).getByRole('button', { name: 'New album' }).click()
  await page.getByRole('textbox', { name: 'Title' }).fill(title)
  await page.getByRole('textbox', { name: 'Text' }).fill('Line one\nLine two')
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.getByRole('heading', { name: title })).toBeVisible()
  await expect(page).toHaveURL(/\/albums\/ho-tay-\d+$/)
  await expect(page.getByText('Line two')).toBeVisible()
  const url = page.url()
  await expect(page.getByText('Empty, so only you can see it')).toBeVisible()

  await visitor.goto('/albums')
  await expect(visitor.getByRole('link', { name: title })).toHaveCount(0)

  const choosing = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'Add the first photos' }).click()
  await (
    await choosing
  ).setFiles([
    { name: 'Hà Nội.jpg', mimeType: 'image/jpeg', buffer: await image('#c0392b') },
    { name: 'broken.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('not an image') },
    { name: 'blue.jpg', mimeType: 'image/jpeg', buffer: await image('#2980b9', 600, 900) },
  ])
  const tile = (name: string) => page.getByRole('button', { name: `Select ${name}` })
  await expect(tile('Hà Nội.jpg')).toBeVisible()
  await expect(tile('blue.jpg')).toBeVisible()
  await expect(page.getByText('broken.jpg is damaged or not a supported photo.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Try again' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Dismiss' }).click()
  await expect(page.getByText('broken.jpg')).toHaveCount(0)

  await tile('blue.jpg').click()
  await dock(page).getByRole('button', { name: 'Remove' }).click()
  await expect(page.getByText('1 photo is only used here')).toBeVisible()
  await page.getByRole('dialog').getByRole('button', { name: 'Remove and delete' }).click()
  await expect(page.getByText('1 photo removed')).toBeVisible()
  await expect(tile('blue.jpg')).toHaveCount(0)

  await visitor.goto('/albums')
  await visitor.getByRole('link', { name: title }).click()
  await expect(visitor.getByText('Line one')).toBeVisible()
  await expect(visitor.getByRole('button', { name: /^Open photo/ })).toHaveCount(1)
  await expect(visitor.getByRole('button', { name: /^(Select|Actions)/ })).toHaveCount(0)

  await page.getByRole('button', { name: 'Edit title and text' }).first().click()
  await page.getByRole('textbox', { name: 'Title' }).fill(`${title} neu`)
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.getByRole('heading', { name: `${title} neu` })).toBeVisible()

  await page.goto('/albums')
  await page.getByRole('button', { name: `Select ${title}` }).focus()
  await page.keyboard.press('Enter')
  await dock(page).getByRole('button', { name: 'Delete' }).click()
  await expect(page.getByText('1 photo is only used here')).toBeVisible()
  await page.getByRole('dialog').getByRole('button', { name: 'Delete' }).click()
  await expect(page.getByText('1 album deleted')).toBeVisible()
  await page.goto(url)
  await expect(page.getByText('Page not found')).toBeVisible()
})

test('photos are reordered by dragging and from their menu', async ({ admin, album }) => {
  const page = await admin.newPage()
  await page.goto(album.path)
  const [a, b, c] = await names(page)
  const photo = (name: string) =>
    page.locator('figure').filter({ has: page.getByRole('button', { name: `Select ${name}` }) })
  const saved = () => page.waitForResponse('**/order')

  let done = saved()
  await photo(c!).dragTo(photo(a!))
  await done
  await expect.poll(() => names(page)).toEqual([c, a, b])
  done = saved()
  await photoAction(page, c!, 'Move later')
  await done
  const menu = page.getByRole('dialog', { name: c! })
  await expect(menu.getByText('Place 2 of 3')).toBeVisible()
  await menu.getByRole('button', { name: 'Move later' }).click()
  await expect(menu.getByText('Place 3 of 3')).toBeVisible()
  await expect(menu.getByRole('button', { name: 'Move later' })).toBeDisabled()
  await menu.getByRole('button', { name: 'Move earlier' }).click()
  await page.keyboard.press('Escape')
  await expect.poll(() => names(page)).toEqual([a, c, b])
  await page.waitForLoadState('networkidle')
  done = saved()
  await photoAction(page, b!, 'Show first')
  await done
  await page.reload()
  expect(await names(page)).toEqual([b, a, c])

  await page.route('**/order', (route) => route.fulfill({ status: 500 }))
  await photoAction(page, c!, 'Move earlier')
  await expect(page.getByText('Something went wrong').first()).toBeVisible()
  await page.keyboard.press('Escape')
  await expect.poll(() => names(page)).toEqual([b, a, c])
})

test('a photo becomes the cover without moving', async ({ admin, album }) => {
  const page = await admin.newPage()
  await page.goto(album.path)
  const before = await names(page)
  await photoAction(page, '27ae60.jpg', 'Use as cover')
  await expect(page.getByText('Saved', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Actions for 27ae60.jpg' }).click()
  await expect(page.getByRole('button', { name: 'Use as cover' })).toBeDisabled()
  await page.keyboard.press('Escape')
  await page.reload()
  expect(await names(page)).toEqual(before)
  await page.goto('/albums')
  const cover = page.locator(`a[href="${album.path}"] img`)
  await expect(cover).toHaveAttribute('data-cover', album.photoIds[1]!)
})

test('a photo gets a description that visitors can read', async ({
  admin,
  album,
  page: visitor,
}) => {
  const page = await admin.newPage()
  await page.goto(album.path)
  await photoAction(page, '27ae60.jpg', 'Add description')
  const text = page.getByRole('dialog').getByRole('textbox', { name: 'Text' })
  await expect(text).toBeFocused()
  await text.fill('Early morning\nat the lake')
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.getByText('Saved', { exact: true })).toBeVisible()
  await expect(page.locator('figcaption')).toHaveText('Early morning at the lake')

  await visitor.setViewportSize({ width: 320, height: 480 })
  await visitor.goto(`${album.path}?photo=${album.photoIds[0]}`)
  const viewer = visitor.getByRole('dialog')
  await expect(viewer).toHaveAccessibleName('Photo 1')
  await expect(viewer.getByText('at the lake')).toHaveCount(0)
  await visitor.keyboard.press('ArrowRight')
  await expect(viewer.getByText('at the lake')).toBeInViewport({ ratio: 1 })
  await expectUsable(visitor, 'viewer with a description')
  await visitor.keyboard.press('Escape')
  await expect(visitor.locator('figcaption')).toHaveText('Early morning at the lake')

  await photoAction(page, '27ae60.jpg', 'Edit description')
  await expect(text).toHaveValue('Early morning\nat the lake')
  await text.fill('')
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.locator('figcaption')).toHaveCount(0)
})

test('selected photos move together', async ({ admin, album }) => {
  const page = await admin.newPage()
  await page.goto(album.path)
  const [a, b, c] = await names(page)
  const photo = (name: string) =>
    page.locator('figure').filter({ has: page.locator(`button[aria-label="Select ${name}"]`) })
  const check = (name: string) => photo(name).locator('button[aria-pressed]').last()
  await check(a!).click()
  await check(b!).click()
  let saved = page.waitForResponse('**/order')
  await photo(a!).dragTo(photo(c!))
  await saved
  await page.keyboard.press('Escape')
  await expect.poll(() => names(page)).toEqual([c, a, b])

  await check(b!).click()
  saved = page.waitForResponse('**/order')
  await photoAction(page, c!, 'Put 1 selected photo in front of this one')
  await saved
  await page.reload()
  expect(await names(page)).toEqual([b, c, a])
})

test('photos and albums are selected with taps, shift and Escape', async ({ admin, album }) => {
  const page = await admin.newPage()
  await page.goto(album.path)
  const photos = page.locator('figure button:first-child')
  const chosen = page.locator('figure button:first-child[aria-pressed=true]')
  await page
    .getByRole('button', { name: /^Select / })
    .first()
    .click()
  await expect(chosen).toHaveCount(1)
  await photos.nth(2).click({ modifiers: ['Shift'] })
  await expect(chosen).toHaveCount(3)
  await photos.nth(1).click()
  await expect(chosen).toHaveCount(2)
  await expect(page).toHaveURL(album.path)
  await page.keyboard.press('Escape')
  await expect(page.getByRole('button', { name: /^Open photo/ })).toHaveCount(3)

  await page.goto('/albums')
  await page.getByRole('button', { name: `Select ${album.title}` }).click()
  await page.getByRole('link', { name: album.title }).click()
  await expect(page).toHaveURL('/albums')
  await expect(dock(page).getByRole('button', { name: 'Clear selection' })).toHaveCount(0)
  await page.getByRole('link', { name: album.title }).click()
  await expect(page).toHaveURL(album.path)
})

test('quick moves are saved in the order they were made', async ({ admin, album }) => {
  const page = await admin.newPage()
  await page.goto(album.path)
  const [a, b, c] = await names(page)
  let first = true
  await page.route('**/order', async (route) => {
    if (first) {
      first = false
      await new Promise((resolve) => setTimeout(resolve, 600))
    }
    await route.continue()
  })
  await photoAction(page, c!, 'Show first')
  await photoAction(page, b!, 'Show first')
  await expect.poll(() => names(page)).toEqual([b, c, a])
  await page.waitForLoadState('networkidle')
  await page.reload()
  expect(await names(page)).toEqual([b, c, a])
})

test('the photo menu works on top of the viewer', async ({ admin, album }) => {
  const page = await admin.newPage()
  await page.goto(`${album.path}?photo=${album.photoIds[0]}`)
  await photoAction(page, 'c0392b.jpg', 'Add to …')
  await page
    .getByRole('dialog', { name: 'Add to …' })
    .getByRole('button', { name: 'Gallery', exact: true })
    .click()
  await expect(page.getByText('Added to Gallery')).toBeVisible()

  await page.getByRole('button', { name: 'Actions for c0392b.jpg' }).last().click()
  await expect(page.getByText(/Shown in: .*Gallery/)).toBeVisible()
  await page.keyboard.press('Escape')
  await photoAction(page, 'c0392b.jpg', 'Remove from here')
  const removal = page.getByRole('dialog', { name: /^Remove 1 photo from/ })
  await expect(removal.getByText('It stays everywhere else it is shown.')).toBeVisible()
  await expect(removal.getByRole('button', { name: 'Remove', exact: true })).toBeEnabled()
  await removal.getByRole('button', { name: 'Cancel' }).click()

  await page.getByRole('button', { name: 'Actions for c0392b.jpg' }).last().click()
  const download = page.waitForEvent('download')
  await page.getByRole('link', { name: 'Download original' }).click()
  expect((await download).suggestedFilename()).toBe('c0392b.jpg')

  await photoAction(page, 'c0392b.jpg', 'Delete everywhere')
  await page
    .getByRole('dialog', { name: /everywhere/ })
    .getByRole('button', { name: 'Delete' })
    .click()
  await expect(page).toHaveURL(album.path)
  await expect(page.getByRole('button', { name: /^Open photo/ })).toHaveCount(2)
  expect((await admin.request.get(`/media/${album.photoIds[0]}/sm`)).status()).toBe(404)
})

test('an album is edited in the overview without losing typed text', async ({ admin, album }) => {
  const page = await admin.newPage()
  await page.goto('/albums')
  await photoAction(page, album.title, 'Edit title and text')
  const dialog = page.getByRole('dialog', { name: 'Edit title and text' })
  await expect(dialog).toBeVisible()
  await page.mouse.click(5, 5)
  await expect(dialog).toHaveCount(0)

  await photoAction(page, album.title, 'Edit title and text')
  await dialog.getByRole('textbox', { name: 'Text' }).fill('A long story')
  await page.mouse.click(5, 5)
  await page.keyboard.press('Escape')
  await expect(dialog.getByRole('textbox', { name: 'Text' })).toHaveValue('A long story')
  await page.route(`**/collections/${album.id}`, async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 500))
    await route.continue()
  })
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(dialog.getByRole('button', { name: 'Saving…' })).toBeDisabled()
  await expect(dialog.getByRole('textbox', { name: 'Text' })).not.toBeEditable()
  await expect(page.getByText('Saved', { exact: true })).toBeVisible()
  await expect(page).toHaveURL('/albums')
  await page.goto(album.path)
  await expect(page.getByText('A long story')).toBeVisible()
})

test('nothing hidden by the search can be deleted', async ({ admin, album }) => {
  const page = await admin.newPage()
  // the search only shows with many albums
  const ids: string[] = []
  for (let i = 0; i < 7; i++) {
    const data = { title: `Search ${i} ${album.id}` }
    const response = await admin.request.post('/api/admin/collections', { data })
    ids.push(((await response.json()) as { id: string }).id)
  }
  await page.goto('/albums')
  const search = page.getByRole('searchbox', { name: 'Search albums' })
  await page.getByRole('button', { name: `Select ${album.title}` }).click()
  await search.fill(`Search 3 ${album.id}`)
  await expect(dock(page).getByRole('button', { name: 'Clear selection' })).toHaveCount(0)
  await page.getByRole('button', { name: `Select Search 3 ${album.id}` }).click()
  await dock(page).getByRole('button', { name: 'Delete' }).click()
  const dialog = page.getByRole('dialog', { name: 'Delete 1 album?' })
  await expect(dialog.getByText(`Search 3 ${album.id}`)).toBeVisible()

  await page.route('**/collections/delete', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 500))
    await route.continue()
  })
  await dialog.getByRole('button', { name: 'Delete' }).click()
  await expect(dialog.getByRole('button', { name: 'Deleting…' })).toBeDisabled()
  await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeDisabled()
  await expect(dialog.getByRole('button', { name: 'Close' })).toBeDisabled()
  await expect(page.getByText('1 album deleted')).toBeVisible()
  await expect(search).toBeVisible()
  await admin.request.post('/api/admin/collections/delete', { data: { ids } })
})

test('an upload does not undo a move in the overview', async ({ admin, album }) => {
  const page = await admin.newPage()
  await page.goto('/albums')
  const order = async () =>
    (await names(page)).filter((name) => name === album.title || name === other)
  const other = `Second ${album.id}`
  const response = await admin.request.post('/api/admin/collections', { data: { title: other } })
  const { id } = (await response.json()) as { id: string }
  const ids = [album.id, id]
  await admin.request.post('/api/admin/collections/order', { data: { ids } })
  let hold = false
  let held = false
  await page.route('**/api/albums', async (route) => {
    const json = await ownAlbums(route, ids)
    if (hold && !held) {
      held = true
      await new Promise((resolve) => setTimeout(resolve, 1500))
    }
    await route.fulfill({ json })
  })
  await page.reload()
  await expect.poll(order).toEqual([album.title, other])

  // the list that follows the upload is asked for before the move and arrives after it
  hold = true
  const bytes = [...(await image('#273c75'))]
  const files = await page.evaluateHandle((content) => {
    const transfer = new DataTransfer()
    transfer.items.add(new File([new Uint8Array(content)], 'late.jpg', { type: 'image/jpeg' }))
    return transfer
  }, bytes)
  await page.getByRole('link', { name: other }).dispatchEvent('drop', { dataTransfer: files })
  await expect.poll(() => held).toBe(true)
  await photoAction(page, other, 'Show first')
  await expect.poll(async () => (await order())[0]).toBe(other)
  await expect(page.getByRole('link', { name: other })).toContainText('1 photo')
  expect(await order()).toEqual([other, album.title])
  await admin.request.post('/api/admin/collections/delete', { data: { ids: [id] } })
})

test('photos are dropped onto an album in the overview', async ({ admin, album }) => {
  const page = await admin.newPage()
  await page.goto('/albums')
  const card = page.getByRole('link', { name: album.title })
  await expect(card).toContainText('3 photos')
  const bytes = [...(await image('#d35400'))]
  const files = await page.evaluateHandle((content) => {
    const transfer = new DataTransfer()
    transfer.items.add(new File([new Uint8Array(content)], 'drop.jpg', { type: 'image/jpeg' }))
    return transfer
  }, bytes)
  await page.locator('h1').dispatchEvent('drop', { dataTransfer: files })
  await expect(page.getByText('Drop the photos onto an album')).toBeVisible()
  await card.dispatchEvent('drop', { dataTransfer: files })
  await expect(page.getByText('1 photo added')).toBeVisible()
  await expect(card).toContainText('4 photos')
})

test('photos can start a new album', async ({ admin, album }) => {
  const page = await admin.newPage()
  await page.goto(album.path)
  await page.getByRole('button', { name: 'Select 27ae60.jpg' }).click()
  await dock(page).getByRole('button', { name: 'Add to …' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'New album' }).click()
  const title = `Copy ${album.id}`
  await page.getByRole('textbox', { name: 'Title' }).fill(title)
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.getByText(`Added to ${title}`)).toBeVisible()

  await photoAction(page, '27ae60.jpg', 'Add to …')
  await expect(page.getByRole('dialog').getByRole('button', { name: title })).toBeDisabled()
  await page.keyboard.press('Escape')
  await page.getByRole('link', { name: 'Have a look' }).click()
  await expect(page.getByRole('heading', { name: title })).toBeVisible()
  expect(await names(page)).toEqual(['27ae60.jpg'])
  await dockMenu(page, 'Delete album')
  await expect(page.getByText('No photos are lost')).toBeVisible()
  await page.getByRole('dialog').getByRole('button', { name: 'Delete' }).click()
  await expect(page).toHaveURL('/albums')
})

test('the owner can hide the tools and see what visitors see', async ({ admin, album }) => {
  const page = await admin.newPage()
  await page.goto(album.path)
  await dockMenu(page, 'Statistics')
  await expect(page.getByRole('dialog').getByText('Likes in the last 7 days')).toBeVisible()
  await page.keyboard.press('Escape')
  await dockMenu(page, 'View as a visitor')
  await expect(page.getByRole('button', { name: /^Select / })).toHaveCount(0)
  await page.reload()
  await expect(page.getByRole('button', { name: /^Select / })).toHaveCount(0)
  await page.getByRole('button', { name: 'Back to editing' }).click()
  await expect(page.getByRole('button', { name: /^Select / })).toHaveCount(3)

  // the links of the owner's page turn the tools back on
  await dockMenu(page, 'View as a visitor')
  await page.goto('/login')
  await page.getByRole('link', { name: 'Edit slideshow' }).click()
  await expect(page.getByRole('heading', { name: 'Edit slideshow' })).toBeVisible()
  await expect(dock(page)).toBeVisible()
})

test('album photos can be put on the homepage and in the gallery', async ({ admin, album }) => {
  const page = await admin.newPage()
  for (const target of ['homepage', 'gallery']) {
    await page.goto(target === 'homepage' ? '/' : '/gallery')
    if (target === 'homepage') {
      await dock(page).getByRole('button', { name: 'Edit slideshow' }).click()
    }
    await dock(page).getByRole('button', { name: 'Choose from albums' }).click()
    const dialog = page.getByRole('dialog')
    await dialog.getByRole('button', { name: album.title }).click()
    await dialog.getByRole('button', { name: 'Select 27ae60.jpg' }).click()
    await dialog.getByRole('button', { name: 'Select 2980b9.jpg' }).click()
    await page.mouse.click(5, 5)
    await page.keyboard.press('Escape')
    await expect(dialog.getByText('2 selected')).toBeVisible()
    await dialog.getByRole('button', { name: 'Add', exact: true }).click()
    await expect(page.getByRole('button', { name: 'Select 27ae60.jpg' })).toBeVisible()
    await dock(page).getByRole('button', { name: 'Choose from albums' }).click()
    await dialog.getByRole('button', { name: album.title }).click()
    await expect(dialog.getByRole('button', { name: 'Select 27ae60.jpg' })).toBeDisabled()
    await page.keyboard.press('Escape')
  }
  await photoAction(page, '27ae60.jpg', 'Add to …')
  await page.getByRole('dialog').getByRole('button', { name: 'Homepage slideshow' }).click()
  await expect(page.getByText('Added to Homepage slideshow')).toBeVisible()

  await page.goto('/')
  const slides = page.getByRole('region', { name: 'Home' })
  await expect(slides.getByText('1 of 2')).toBeVisible()
  await page.keyboard.press('ArrowRight')
  await expect(slides.getByText('2 of 2')).toBeVisible()
  await slides.getByRole('button', { name: 'Open photo 2' }).click()
  await expect(page.getByRole('dialog')).toHaveAccessibleName('Photo 2')
  await page.keyboard.press('Escape')
  await expect(page).toHaveURL('/')

  await dock(page).getByRole('button', { name: 'Edit slideshow' }).click()
  await page.getByRole('button', { name: 'Select 27ae60.jpg' }).click()
  await page.locator('#content').getByRole('button', { name: 'Done' }).first().click()
  await expect(dock(page).getByRole('button', { name: 'Edit slideshow' })).toBeVisible()
  await expect(slides.getByText('1 of 2')).toBeVisible()
  await slides.getByRole('button', { name: 'Pause slideshow' }).click()
  await expect(slides.getByRole('button', { name: 'Play slideshow' })).toBeVisible()
  for (const viewport of [
    { width: 640, height: 360 },
    { width: 320, height: 256 },
  ]) {
    await page.setViewportSize(viewport)
    await expectUsable(page, `slideshow at ${viewport.width}px`)
  }

  const kept = album.photoIds.slice(1)
  await admin.request.post('/api/admin/collections/delete', { data: { ids: [album.id] } })
  expect((await admin.request.get(`/media/${album.photoIds[0]}/sm`)).status()).toBe(404)
  expect((await admin.request.get(`/media/${kept[0]}/sm`)).status()).toBe(200)
  for (const target of ['homepage', 'gallery']) {
    await admin.request.post(`/api/admin/collections/${target}/remove`, { data: { ids: kept } })
  }
  expect((await admin.request.get(`/media/${kept[0]}/sm`)).status()).toBe(404)
})

test('albums are reordered by dragging and from their menu', async ({ admin }) => {
  const page = await admin.newPage()
  const stamp = crypto.randomUUID().slice(0, 8)
  const titles = ['One', 'Two', 'Three'].map((title) => `${title} ${stamp}`)
  const ids: string[] = []
  for (const title of titles) {
    const response = await admin.request.post('/api/admin/collections', { data: { title } })
    ids.push(((await response.json()) as { id: string }).id)
  }
  const [one, two, three] = titles as [string, string, string]
  await page.route('**/api/albums', async (route) =>
    route.fulfill({ json: await ownAlbums(route, ids) })
  )
  await page.goto('/albums')
  const tile = (title: string) =>
    page.getByRole('listitem').filter({ has: page.getByRole('link', { name: title }) })
  const order = () => names(page)
  await expect.poll(order).toEqual([one, two, three])

  let saved = page.waitForResponse('**/collections/order')
  // dragTo() scrolls before the drag has begun, and then picks up whatever is under the mouse
  await tile(three).hover()
  await page.mouse.down()
  const start = (await tile(three).boundingBox())!
  await page.mouse.move(start.x + start.width / 2 + 15, start.y + start.height / 2, { steps: 4 })
  await tile(one).hover()
  await tile(one).hover()
  await page.mouse.up()
  await saved
  await expect.poll(order).toEqual([three, one, two])
  saved = page.waitForResponse('**/collections/order')
  await photoAction(page, two, 'Move earlier')
  await saved
  await expect(page.getByRole('dialog', { name: two }).getByRole('status')).toBeVisible()
  await page.reload()
  await expect.poll(order).toEqual([three, two, one])
  await admin.request.post('/api/admin/collections/delete', { data: { ids } })
})

test('albums are sorted by date, last change and name', async ({ admin, page: visitor }) => {
  const stamp = crypto.randomUUID().slice(0, 8)
  const titles = ['Cầu 10', 'Ánh', 'Cầu 9'].map((title) => `${title} ${stamp}`)
  const [bridge10, light, bridge9] = titles as [string, string, string]
  const ids: string[] = []
  for (const title of titles) {
    const response = await admin.request.post('/api/admin/collections', { data: { title } })
    ids.push(((await response.json()) as { id: string }).id)
    await upload(admin.request, ids.at(-1)!, 'a.jpg', '#e1b12c')
  }
  await admin.request.patch(`/api/admin/collections/${ids[1]}`, { data: { description: 'New' } })
  const page = await admin.newPage()
  await page.goto('/albums')
  const order = async (on = page) =>
    (await on.locator('li h3').allTextContents())
      .map((title) => title.trim())
      .filter((title) => titles.includes(title))
  const sort = page.getByRole('combobox', { name: 'Sort albums' })
  await expect(sort.getByRole('option', { selected: true })).toHaveText('Default order')
  await expect.poll(() => order()).toEqual([bridge10, light, bridge9])
  await expect(page.getByText('Drag albums to change')).toBeVisible()
  await sort.selectOption('Newest first')
  await expect.poll(() => order()).toEqual([bridge9, light, bridge10])
  await sort.selectOption('Recently updated')
  await expect.poll(() => order()).toEqual([light, bridge9, bridge10])
  await sort.selectOption('Name')
  await expect.poll(() => order()).toEqual([light, bridge9, bridge10])
  // the arranged order cannot be changed while another one is on screen
  await expect(page.getByText('Drag albums to change')).toHaveCount(0)
  await page.getByRole('button', { name: `Actions for ${light}` }).click()
  await expect(page.getByRole('dialog').getByRole('button', { name: 'Move later' })).toHaveCount(0)
  await page.keyboard.press('Escape')

  await visitor.goto('/albums')
  await visitor.getByRole('combobox', { name: 'Sort albums' }).selectOption('Name')
  await visitor.getByRole('link', { name: light }).click()
  await visitor.locator('#content').getByRole('link', { name: 'Albums' }).click()
  await expect.poll(() => order(visitor)).toEqual([light, bridge9, bridge10])
  await visitor.reload()
  await expect.poll(() => order(visitor)).toEqual([bridge10, light, bridge9])
  await admin.request.post('/api/admin/collections/delete', { data: { ids } })
})

test('the admin sees new likes and opens the photo', async ({ admin, album, browser }) => {
  const visitor = await (await browser.newContext()).newPage()
  await visitor.request.put(`/api/photos/${album.photoIds[1]}/like`)
  const page = await admin.newPage()
  await page.goto('/about')
  const seen = page.waitForResponse('**/likes/seen')
  await page.getByRole('button', { name: /^Show new likes: \d+$/ }).click()
  await seen
  const list = page.getByRole('dialog', { name: 'New likes' })
  const entry = list.getByRole('link').filter({ hasText: '27ae60.jpg' })
  await expect(entry.first()).toContainText('1 new like')
  await page.locator(`a[href="${album.path}?photo=${album.photoIds[1]}"]`).click()
  await expect(page).toHaveURL(`${album.path}?photo=${album.photoIds[1]}`)
  await expect(page.getByRole('dialog')).toHaveAccessibleName('Photo 2')
  await visitor.context().close()
})

test('each upload problem is explained', async ({ admin, album }) => {
  const page = await admin.newPage()
  await page.goto(album.path)
  const add = async (file: { name: string; mimeType: string; buffer: Buffer }) => {
    const choosing = page.waitForEvent('filechooser')
    await dock(page).getByRole('button', { name: 'Add photos' }).click()
    await (await choosing).setFiles(file)
  }
  const jpeg = { mimeType: 'image/jpeg', buffer: await image('#8e44ad') }
  await add({ name: 'notes.pdf', mimeType: 'application/pdf', buffer: Buffer.from('x') })
  await expect(page.getByText('notes.pdf is damaged or not a supported photo.')).toBeVisible()
  await add({ name: 'huge.jpg', mimeType: 'image/jpeg', buffer: Buffer.alloc(20_000_001) })
  await expect(page.getByText('huge.jpg is larger than 20 MB.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Try again' })).toHaveCount(0)

  await page.route('**/upload?*', (route) => route.abort())
  await add({ name: 'offline.jpg', ...jpeg })
  await expect(page.getByText('offline.jpg could not be sent.')).toBeVisible()
  await page.unroute('**/upload?*')
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(page.getByRole('button', { name: 'Select offline.jpg' })).toBeVisible()
  await expect(page.getByText('1 photo added')).toBeVisible()
})

test('many photos show one progress and are dealt with together', async ({ admin, album }) => {
  const page = await admin.newPage()
  await page.goto(album.path)
  const files = await Promise.all(
    ['#16a085', '#f39c12', '#7f8c8d'].map(async (color, i) => ({
      name: `many-${i}.jpg`,
      mimeType: 'image/jpeg',
      buffer: await image(color),
    }))
  )
  const choose = async () => {
    const choosing = page.waitForEvent('filechooser')
    await dock(page).getByRole('button', { name: 'Add photos' }).click()
    await (await choosing).setFiles(files)
  }
  await page.route('**/upload?*', (route) => route.abort())
  await choose()
  await expect(page.getByRole('button', { name: 'Try again' })).toHaveCount(3)
  await page.getByRole('button', { name: 'Dismiss all' }).click()
  await expect(page.getByText('could not be sent')).toHaveCount(0)

  await choose()
  await expect(page.getByRole('button', { name: 'Try again' })).toHaveCount(3)
  await page.unroute('**/upload?*')
  await page.route('**/upload?*', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 300))
    await route.continue()
  })
  await page.getByRole('button', { name: 'Try all again' }).click()
  await expect(page.getByText('0 of 3 photos uploaded')).toBeVisible()
  await expect(page.getByText('3 photos added')).toBeVisible()
  await expect(page.getByRole('button', { name: /^Select many-/ })).toHaveCount(3)
})

test('new photos can only be added in an album', async ({ admin }) => {
  const page = await admin.newPage()
  await page.goto('/gallery')
  await expect(dock(page).getByRole('button', { name: 'Choose from albums' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Add photos' })).toHaveCount(0)
  await page.goto('/')
  await dock(page).getByRole('button', { name: 'Edit slideshow' }).click()
  await expect(page.getByRole('button', { name: 'Add photos' })).toHaveCount(0)
  for (const target of ['homepage', 'gallery']) {
    const response = await admin.request.post(
      `/api/admin/collections/${target}/upload?name=a.jpg`,
      { headers: { 'content-type': 'application/octet-stream' }, data: await image('#8e44ad') }
    )
    expect(response.status(), target).toBe(404)
  }
})
