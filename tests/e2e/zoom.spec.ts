import AxeBuilder from '@axe-core/playwright'
import { expect, expectUsable, test } from './helpers'

// Browser zoom divides the CSS viewport, so a 1280x720 screen at 200% lays out as 640x360.
const zoomed = {
  '1280x720 at 200%': { width: 640, height: 360 },
  '1440x900 at 200%': { width: 720, height: 450 },
  '1920x1080 at 200%': { width: 960, height: 540 },
  '1280x1024 at 400%': { width: 320, height: 256 },
}

for (const [name, viewport] of Object.entries(zoomed)) {
  test(`everything fits and stays reachable on ${name}`, async ({ admin, album }) => {
    const page = await admin.newPage()
    await page.setViewportSize(viewport)
    for (const lang of ['de', 'vi', 'en']) {
      await admin.addCookies([{ name: 'language', value: lang, url: 'http://localhost' }])
      for (const path of ['/', '/albums', album.path, '/about', '/login', '/gallery', '/imprint']) {
        await page.goto(path)
        await expectUsable(page, `${lang} ${path}`)
      }
    }
    await page.getByRole('button', { name: /^Language/ }).click()
    await expect(page.getByRole('button', { name: 'Tiếng Việt' })).toBeInViewport({ ratio: 1 })
    await expectUsable(page, 'language menu')
    await page.goto(album.path)
    const sheet = page.getByRole('dialog')
    await page.getByRole('button', { name: 'Actions for 2980b9.jpg' }).click()
    await expect(sheet.getByRole('button', { name: 'Delete everywhere' })).toBeVisible()
    await expectUsable(page, 'photo menu')
    await page.keyboard.press('Escape')
    await page.getByRole('button', { name: 'Select 2980b9.jpg' }).click()
    await expectUsable(page, 'selection')
    await page.goto(`${album.path}?photo=${album.photoIds[1]}`)
    await expectUsable(page, 'viewer')
    const viewer = page.getByRole('dialog')
    for (const button of await viewer.getByRole('button').all()) {
      await expect(button).toBeInViewport({ ratio: 1 })
    }
    const photo = (await viewer.getByRole('img').boundingBox())!
    expect(photo.y + photo.height).toBeLessThanOrEqual(viewport.height + 1)
    expect(photo.height).toBeGreaterThan(80)
    await viewer.getByRole('button', { name: 'Close' }).click()

    await page.getByRole('navigation').getByRole('link', { name: 'Albums' }).click()
    await expect(page).toHaveURL('/albums')
  })
}

test('the editing dock stays on one line', async ({ admin, album }) => {
  const page = await admin.newPage()
  const dock = page.getByRole('toolbar')
  for (const width of [390, 1024, 1280]) {
    await page.setViewportSize({ width, height: 800 })
    for (const lang of ['de', 'vi', 'en']) {
      await admin.addCookies([{ name: 'language', value: lang, url: 'http://localhost' }])
      await page.goto(album.path)
      expect((await dock.boundingBox())!.height, `${lang} ${width}px`).toBeLessThan(56)
      await page.locator('figure button[aria-pressed]').first().click()
      expect((await dock.boundingBox())!.height, `${lang} ${width}px`).toBeLessThan(56)
      await expectUsable(page, `${lang} dock at ${width}px`)
    }
  }
})

test('the buttons above a photo fit on one row on a phone', async ({ page, context, album }) => {
  await page.setViewportSize({ width: 360, height: 740 })
  for (const lang of ['de', 'vi', 'en']) {
    await context.addCookies([{ name: 'language', value: lang, url: 'http://localhost' }])
    await page.goto(`${album.path}?photo=${album.photoIds[0]}`)
    const buttons = page.getByRole('dialog').locator('> div').first().getByRole('button')
    await expect(buttons).toHaveCount(3)
    const middles = await buttons.evaluateAll((all) =>
      all.map((button) => {
        const { top, height } = button.getBoundingClientRect()
        return Math.round(top + height / 2)
      })
    )
    expect(new Set(middles).size, `${lang}: ${middles}`).toBe(1)
  }
})

test('the menu fits on one row on a small laptop', async ({ admin }) => {
  const page = await admin.newPage()
  await page.setViewportSize({ width: 1024, height: 768 })
  for (const lang of ['de', 'vi', 'en']) {
    await admin.addCookies([{ name: 'language', value: lang, url: 'http://localhost' }])
    await page.goto('/gallery')
    expect((await page.locator('header').boundingBox())!.height, lang).toBeLessThan(90)
  }
})

for (const colorScheme of ['light', 'dark'] as const) {
  test(`pages pass the automated accessibility checks in ${colorScheme}`, async ({
    admin,
    album,
  }) => {
    const page = await admin.newPage()
    await page.emulateMedia({ colorScheme })
    for (const path of [
      '/',
      '/albums',
      album.path,
      `${album.path}?photo=${album.photoIds[0]}`,
      '/about',
      '/login',
      '/imprint',
      '/privacy-policy',
      '/gallery',
    ]) {
      await page.goto(path)
      await page.waitForLoadState('networkidle')
      const { violations } = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
        .analyze()
      const found = violations.flatMap((item) =>
        item.nodes.map((node) => `${item.id}: ${node.html.slice(0, 140)}`)
      )
      expect(found, path).toEqual([])
    }
  })
}
