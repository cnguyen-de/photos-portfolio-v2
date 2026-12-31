import tailwindcss from '@tailwindcss/vite'

export default defineNuxtConfig({
  compatibilityDate: '2026-12-01',
  // The app is a folder of files. The Worker only answers what wrangler.jsonc sends to it.
  ssr: false,
  $development: { runtimeConfig: { cacheSeconds: 0 } },
  nitro: {
    preset: 'cloudflare_module',
    cloudflare: { deployConfig: true, nodeCompat: true },
    prerender: { routes: ['/'] },
  },
  modules: ['@nuxtjs/i18n', 'nuxt-auth-utils'],
  css: [
    '@fontsource/be-vietnam-pro/400.css',
    '@fontsource/be-vietnam-pro/600.css',
    '@fontsource/be-vietnam-pro/600-italic.css',
    '~/assets/css/brush.css',
    '~/assets/css/main.css',
  ],
  vite: { plugins: [tailwindcss()] },
  components: [{ path: '~/components', pathPrefix: false }],
  typescript: { strict: true },
  app: {
    head: {
      title: 'Bich Bui Photos',
      meta: [
        { name: 'viewport', content: 'width=device-width, initial-scale=1' },
        { name: 'description', content: 'Photos by Bich Bui' },
      ],
      link: [{ rel: 'icon', href: '/favicon.ico' }],
      // Before the first paint, or a dark page would flash white. useTheme.ts takes over from here.
      script: [
        {
          innerHTML:
            "document.documentElement.dataset.theme=(/\\btheme=(dark|light)/.exec(document.cookie)||[])[1]||(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light')",
        },
      ],
    },
  },
  // Paths that are no page get the status 404, or bots that look for files such as `/.env` go on.
  experimental: { viewTransition: true, early404: true },
  runtimeConfig: {
    adminEmails: '',
    // Visitors get changes this late. It keeps bots from using up what the database may read in a day.
    cacheSeconds: 60,
    oauth: {
      google: {
        authorizationURL: 'https://accounts.google.com/o/oauth2/v2/auth',
        tokenURL: 'https://oauth2.googleapis.com/token',
        userURL: 'https://www.googleapis.com/oauth2/v3/userinfo',
      },
    },
    session: { maxAge: 60 * 60 * 24 * 30 },
  },
  hooks: {
    // Otherwise missing files of the app never reach server/routes/_nuxt.
    'nitro:init': (nitro) => {
      for (const assets of nitro.options.publicAssets) assets.fallthrough = true
    },
  },
  routeRules: {
    '/photos-manager/albums/**': { redirect: '/albums/**' },
    '/photos-manager/gallery': { redirect: '/gallery' },
    '/photos-manager/**': { redirect: '/' },
    '/api/**': { headers: { 'cache-control': 'no-store' } },
    '/**': {
      headers: {
        'x-content-type-options': 'nosniff',
        'referrer-policy': 'strict-origin-when-cross-origin',
        'x-frame-options': 'DENY',
        'strict-transport-security': 'max-age=31536000',
        'permissions-policy': 'camera=(), microphone=(), geolocation=()',
      },
    },
  },
  i18n: {
    strategy: 'no_prefix',
    defaultLocale: 'en',
    locales: [
      { code: 'en', language: 'en', name: 'English', file: 'en.json' },
      { code: 'de', language: 'de', name: 'Deutsch', file: 'de.json' },
      { code: 'vi', language: 'vi', name: 'Tiếng Việt', file: 'vi.json' },
    ],
    detectBrowserLanguage: { useCookie: true, cookieKey: 'language', fallbackLocale: 'en' },
  },
})
