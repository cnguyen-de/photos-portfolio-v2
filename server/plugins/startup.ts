import { mkdirSync } from 'node:fs'

export default defineNitroPlugin((nitro) => {
  const { dataDir, appSecret, adminEmails } = useRuntimeConfig()
  if (!import.meta.dev && appSecret.length < 32) {
    throw new Error('NUXT_APP_SECRET must be set to at least 32 characters')
  }
  if (!parseAdminEmails(adminEmails).length) {
    console.warn('NUXT_ADMIN_EMAILS is empty, so nobody can manage photos')
  }
  const paths = dataPaths(dataDir)
  mkdirSync(paths.root, { recursive: true })
  const db = initDb(paths.db)
  const ready = prepareDataDir(paths)
  ready.catch((error) => {
    console.error('Data directory is not usable', error)
    process.exit(1)
  })
  nitro.hooks.hook('request', () => ready)
  nitro.hooks.hook('close', () => {
    db.$client.close()
  })
})
