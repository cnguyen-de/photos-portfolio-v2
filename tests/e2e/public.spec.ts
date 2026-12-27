import { expect, test } from '@playwright/test'
import sharp from 'sharp'

test('every page answers and keeps the console clean', async ({ page }) => {
  const problems: string[] = []
  page.on('pageerror', (error) => problems.push(error.message))
  page.on('console', (message) => {
    // other tests delete their photos while this one runs
    if (message.location().url.includes('/media/')) return
    if (['error', 'warning'].includes(message.type())) problems.push(message.text())
  })
  for (const path of [
    '/',
    '/gallery',
    '/albums',
    '/about',
    '/login',
    '/imprint',
    '/terms-of-service',
    '/privacy-policy',
  ]) {
    const response = await page.goto(path)
    expect(response!.status(), path).toBe(200)
    await expect(page).toHaveTitle(/.+ · Bich Bui Photos$/)
    const nav = page.getByRole('navigation', { name: 'Main navigation' })
    await expect(nav).toBeVisible()
    const hasEntry = ['/', '/gallery', '/albums'].includes(path)
    await expect(nav.locator('[aria-current=page] .brush')).toHaveCount(hasEntry ? 1 : 0)
  }
  expect(problems).toEqual([])
})

test('unknown pages and albums say so', async ({ page }) => {
  for (const path of ['/nope', '/albums/nope', '/albums/gallery']) {
    await page.goto(path)
    await expect(page.getByText('Page not found'), path).toBeVisible()
  }
})

test('a visitor only gets the cookies that the privacy page names', async ({ page, context }) => {
  for (const path of ['/', '/gallery', '/albums', '/login']) {
    await page.goto(path)
    await page.waitForLoadState('networkidle')
  }
  expect((await context.cookies()).map((cookie) => cookie.name)).toEqual(['language'])
})

test('the chosen language is remembered', async ({ page }) => {
  await page.goto('/gallery')
  const menu = page.getByRole('button', { name: 'Language: English' })
  await menu.click()
  await expect(page.getByRole('button', { name: 'Tiếng Việt' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('button', { name: 'Deutsch' })).toHaveCount(0)
  await expect(menu).toBeFocused()
  await menu.click()
  await page.locator('h1').click()
  await expect(page.getByRole('button', { name: 'Deutsch' })).toHaveCount(0)
  await menu.click()
  await page.getByRole('button', { name: 'Deutsch' }).click()
  await expect(page.getByRole('heading', { name: 'Galerie' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Sprache: Deutsch' })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Galerie' })).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('lang', 'de')
})

test('the legal pages speak every language', async ({ page, context }) => {
  for (const [language, imprint, privacy, about] of [
    ['en', 'Imprint', 'Privacy', 'When you like a photo'],
    ['de', 'Impressum', 'Datenschutz', 'Wenn Ihnen ein Foto gefällt'],
    ['vi', 'Thông tin pháp lý', 'Quyền riêng tư', 'Khi bạn thích một bức ảnh'],
  ] as const) {
    await context.addCookies([{ name: 'language', value: language, url: 'http://localhost' }])
    await page.goto('/')
    await page.getByRole('contentinfo').getByRole('link', { name: imprint }).click()
    await expect(page.getByRole('heading', { name: imprint, level: 1 })).toBeVisible()
    await expect(page.getByText('HRB')).toBeVisible()
    await page.getByRole('contentinfo').getByRole('link', { name: privacy }).click()
    await expect(page.getByRole('heading', { name: privacy, level: 1 })).toBeVisible()
    await expect(page.getByRole('heading', { name: about })).toBeVisible()
  }
})

test('the brush stroke stays behind the current menu entry while scrolling', async ({ page }) => {
  await page.goto('/privacy-policy')
  await page.getByRole('navigation').getByRole('link', { name: 'Gallery' }).click()
  const current = page.locator('[aria-current=page] .brush')
  const darkest = async () => {
    const { data } = await sharp(await current.screenshot({ animations: 'disabled' }))
      .greyscale()
      .raw()
      .toBuffer({ resolveWithObject: true })
    return data.filter((value) => value < 60).length / data.length
  }
  await expect.poll(darkest).toBeGreaterThan(0.4)
  await page.setViewportSize({ width: 1280, height: 620 })
  await page.evaluate(() => {
    document.body.style.minHeight = '3000px'
    window.scrollTo(0, 900)
  })
  await expect.poll(darkest).toBeGreaterThan(0.4)
})

test.describe('with a Vietnamese browser', () => {
  test.use({ locale: 'vi-VN' })
  test('the site starts in Vietnamese', async ({ page }) => {
    await page.goto('/gallery')
    await expect(page.getByRole('heading', { name: 'Trưng bày' })).toBeVisible()
  })
})

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
  test('every page is one tap away', async ({ page }) => {
    await page.goto('/gallery')
    expect((await page.locator('header').boundingBox())!.height).toBeLessThan(110)
    const nav = page.getByRole('navigation', { name: 'Main navigation' })
    for (const name of ['Home', 'Gallery', 'Albums']) {
      await expect(nav.getByRole('link', { name })).toBeInViewport({ ratio: 1 })
    }
    await nav.getByRole('link', { name: 'Albums' }).tap()
    await expect(page).toHaveURL('/albums')
  })
})

test('the look follows the device until the visitor chooses', async ({ page }) => {
  const look = page.locator('html')
  const toggle = page.getByRole('button', { name: 'Dark mode' })
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.goto('/gallery')
  await expect(look).toHaveAttribute('data-theme', 'dark')
  await page.emulateMedia({ colorScheme: 'light' })
  await expect(look).toHaveAttribute('data-theme', 'light')

  await toggle.click()
  await expect(look).toHaveAttribute('data-theme', 'dark')
  await page.reload()
  await expect(look).toHaveAttribute('data-theme', 'dark')
  await expect(toggle).toHaveAttribute('aria-pressed', 'true')

  // back to what the device has, so the device decides again
  await toggle.click()
  await expect(look).toHaveAttribute('data-theme', 'light')
  await page.emulateMedia({ colorScheme: 'dark' })
  await expect(look).toHaveAttribute('data-theme', 'dark')
})
