import { defineConfig, devices } from '@playwright/test'
import { CACHE_SECONDS, CACHED_SITE } from './tests/e2e/cachedSite'

const external = process.env.E2E_BASE_URL
const baseURL = external ?? 'http://localhost:3198'
const google = 'http://localhost:3199'

const vars = {
  NUXT_APP_SECRET: 'e2e-only-password-with-32-characters',
  NUXT_ADMIN_EMAILS: 'admin@example.com',
  NUXT_OAUTH_GOOGLE_CLIENT_ID: 'e2e',
  NUXT_OAUTH_GOOGLE_CLIENT_SECRET: 'e2e',
  NUXT_OAUTH_GOOGLE_AUTHORIZATION_URL: `${google}/auth`,
  NUXT_OAUTH_GOOGLE_TOKEN_URL: `${google}/token`,
  NUXT_OAUTH_GOOGLE_USER_URL: `${google}/user`,
}

/** Changes show at once, as most tests expect it, unless `cacheSeconds` says otherwise. */
function site(url: string, folder: string, cacheSeconds = 0) {
  const storage = `--local --persist-to .wrangler/${folder}`
  const all = Object.entries({ ...vars, NUXT_CACHE_SECONDS: cacheSeconds })
  return {
    command: [
      `rm -rf .wrangler/${folder}`,
      `CI=1 wrangler d1 migrations apply photos-portfolio ${storage}`,
      `wrangler dev --port ${new URL(url).port} --inspector-port 0 ${storage} ${all
        .map(([name, value]) => `--var ${name}:${value}`)
        .join(' ')}`,
    ].join(' && '),
    url: `${url}/api/albums`,
  }
}

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: [['list']],
  use: { baseURL, actionTimeout: 5_000, trace: 'retain-on-failure', locale: 'en-US' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    { command: 'node tests/e2e/fake-google.ts', url: google },
    ...(external ? [] : [site(baseURL, 'e2e'), site(CACHED_SITE, 'e2e-cached', CACHE_SECONDS)]),
  ],
})
