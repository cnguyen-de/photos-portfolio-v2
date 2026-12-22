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

test('unknown pages and albums answer 404', async ({ page }) => {
  for (const path of ['/nope', '/albums/nope', '/albums/gallery']) {
    expect((await page.goto(path))!.status(), path).toBe(404)
    await expect(page.getByText('Page not found')).toBeVisible()
  }
})

test('the chosen language is remembered', async ({ page }) => {
  await page.goto('/gallery')
  await page.getByRole('link', { name: 'Deutsch' }).click()
  await expect(page.getByRole('heading', { name: 'Galerie' })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Galerie' })).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('lang', 'de')
})

test('a language chosen before the page has loaded is applied', async ({ page }) => {
  let release = () => {}
  const held = new Promise<void>((resolve) => (release = resolve))
  await page.route('**/_nuxt/*.js', async (route) => {
    await held
    await route.continue()
  })
  await page.goto('/gallery', { waitUntil: 'commit' })
  await page.getByRole('link', { name: 'Deutsch' }).click()
  release()
  await expect(page.getByRole('heading', { name: 'Galerie' })).toBeVisible()
})

test('the language link only ever returns to this site', async ({ request }) => {
  for (const [referer, target] of [
    ['http://localhost/albums?photo=1', '/albums?photo=1'],
    ['http://localhost//evil.example/x', '/evil.example/x'],
    ['nonsense', '/'],
  ]) {
    const response = await request.get('/language/vi', { headers: { referer }, maxRedirects: 0 })
    expect(response.headers().location).toBe(target)
  }
  expect((await request.get('/language/xx')).status()).toBe(404)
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
    const nav = page.getByRole('navigation', { name: 'Main navigation' })
    for (const name of ['Home', 'Gallery', 'Albums']) {
      await expect(nav.getByRole('link', { name })).toBeInViewport({ ratio: 1 })
    }
    await nav.getByRole('link', { name: 'Albums' }).tap()
    await expect(page).toHaveURL('/albums')
  })
})
