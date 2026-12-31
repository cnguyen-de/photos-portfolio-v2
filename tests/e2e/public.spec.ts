import { expect, test } from './helpers'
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

// right after a deploy a browser can ask for a file that has not arrived everywhere yet
test('a missing app file is not found, and nobody keeps that answer', async ({ request }) => {
  const missing = await request.get('/_nuxt/missing.js')
  expect(missing.status()).toBe(404)
  expect(missing.headers()['cache-control'] ?? '').not.toMatch(/immutable|max-age=[1-9]/)
  expect((await request.head('/_nuxt/missing.js')).status()).toBe(404)
  expect((await request.post('/albums')).status()).toBe(405)

  for (const path of ['/', '/albums', '/albums/any-album?photo=1', '/imprint']) {
    const page = await request.get(path, { headers: { accept: 'text/html' } })
    expect(page.status(), path).toBe(200)
    expect(page.headers()['content-type'], path).toContain('text/html')
    expect(page.headers()['x-frame-options'], path).toBe('DENY')
    expect(page.headers()['cache-control'] ?? '', path).not.toMatch(/immutable|max-age=[1-9]/)
    const file = /\/_nuxt\/[\w-]+\.js/.exec(await page.text())![0]
    const script = await request.get(file)
    expect(script.headers()['content-type'], path).toContain('javascript')
    expect(script.headers()['cache-control'], path).toContain('immutable')
  }
})

test('paths that are no page of the app are not found', async ({ request, baseURL }) => {
  const junk = ['/.env', '/.git/config', '/wp-login.php', '/config.json', '/nope', '/gallery/x']
  const api = ['/api/nope', '/api//admin/stats', '//api/admin/stats', '/media/x', '/auth/x']
  for (const path of [...junk, ...api, '/albums/a/b', '/.env?x=/albums']) {
    expect((await request.get(`${baseURL}${path}`)).status(), path).toBe(404)
  }
  for (const path of ['/impressum', '/datenschutz', '/Albums', '/gallery/', '/about?x=1']) {
    expect((await request.get(path)).status(), path).toBe(200)
  }
})

test('no page runs a script that is not part of the app', async ({ browser }) => {
  // the first is a file, the others come from the Worker
  for (const path of ['/', '/gallery', '/albums/any-album', '/nope']) {
    const context = await browser.newContext()
    const page = await context.newPage()
    const response = await page.goto(path)
    const headers = response!.headers()
    expect(headers['strict-transport-security'], path).toContain('max-age=')
    expect(headers['content-security-policy'], path).toMatch(/script-src 'self' [^;]*'sha256-/)
    expect(headers['content-security-policy'], path).not.toContain('unsafe')
    // the script in the head of the page still runs, one that was slipped in does not
    await expect(page.locator('html'), path).toHaveAttribute('data-theme', /light|dark/)
    const ran = await page.evaluate(() => {
      const script = document.createElement('script')
      script.textContent = 'window.slippedIn = true'
      document.head.append(script)
      return 'slippedIn' in window
    })
    expect(ran, path).toBe(false)
    await context.close()
  }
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
    ['vi', 'Thông tin pháp lý', 'Quyền riêng tư', 'Khi bạn bấm thích ảnh'],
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

test('the brush stroke reaches behind the first and last letter of every line', async ({
  page,
  admin,
  album,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const card = page.locator(`a[href="${album.path}"]`)
  const text = card.locator('h3 span')
  const lines = () =>
    text.evaluate((element) => {
      const range = document.createRange()
      range.selectNodeContents(element.firstChild!)
      return [...range.getClientRects()]
        .filter(({ width }) => width > 12)
        .map(({ x, y, width, height }) => ({ x, y, width, height }))
    })
  for (const [title, count] of [
    ['Biển', 1],
    ['Quang Binh 2021.01', 1],
    ['Mù Căng Chải. Thu hoạch lúa 2020.10', 2],
  ] as const) {
    await admin.request.patch(`/api/admin/collections/${album.id}`, { data: { title } })
    await page.goto('/albums')
    await text.waitFor()
    await page.evaluate(() => document.fonts.ready)
    const before = await lines()
    expect(before, title).toHaveLength(count)
    await card.hover()
    // only the paint is left to see
    await text.evaluate((element) => element.style.setProperty('color', 'transparent'))
    const after = await lines()
    expect(after.map(({ width }) => width)).toEqual(before.map(({ width }) => width))
    for (const line of after) {
      const letter = { y: line.y + line.height * 0.25, width: 10, height: line.height * 0.55 }
      for (const x of [line.x, line.x + line.width - letter.width]) {
        const { data } = await sharp(await page.screenshot({ clip: { x, ...letter } }))
          .greyscale()
          .raw()
          .toBuffer({ resolveWithObject: true })
        const painted = data.filter((value) => value < 60).length / data.length
        expect(painted, `${title} at ${Math.round(x)}, ${Math.round(line.y)}`).toBeGreaterThan(0.93)
      }
    }
  }
})

test.describe('with a Vietnamese browser', () => {
  test.use({ locale: 'vi-VN' })
  test('the site starts in Vietnamese', async ({ page }) => {
    await page.goto('/gallery')
    await expect(page.getByRole('heading', { name: 'Thư viện ảnh' })).toBeVisible()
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
