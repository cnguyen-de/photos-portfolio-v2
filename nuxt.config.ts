export default defineNuxtConfig({
  compatibilityDate: '2026-12-01',
  typescript: { strict: true },
  runtimeConfig: {
    dataDir: './data',
    adminEmails: '',
    maxUploadMb: 60,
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
