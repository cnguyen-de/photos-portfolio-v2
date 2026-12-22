export default defineNuxtConfig({
  compatibilityDate: '2026-12-01',
  modules: ['nuxt-auth-utils'],
  typescript: { strict: true },
  runtimeConfig: {
    dataDir: './data',
    adminEmails: '',
    maxUploadMb: 60,
    oauth: {
      google: {
        authorizationURL: 'https://accounts.google.com/o/oauth2/v2/auth',
        tokenURL: 'https://oauth2.googleapis.com/token',
        userURL: 'https://www.googleapis.com/oauth2/v3/userinfo',
      },
    },
    session: { maxAge: 60 * 60 * 24 * 30 },
  },
  routeRules: {
    '/api/**': { headers: { 'cache-control': 'no-store' } },
    '/**': {
      headers: {
        'x-content-type-options': 'nosniff',
        'referrer-policy': 'strict-origin-when-cross-origin',
        'x-frame-options': 'DENY',
      },
    },
  },
})
