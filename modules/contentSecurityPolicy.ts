import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { defineNuxtModule } from 'nuxt/kit'

/** The scripts inside the page by their hash, so that no other one can run. */
function inlineScriptHashes(html: string) {
  return [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)]
    .filter(([, attributes = '']) => !/\bsrc=|application\/json/.test(attributes))
    .map(([, , code = '']) => `'sha256-${createHash('sha256').update(code).digest('base64')}'`)
}

/** Tells browsers what the pages may load. Only in a build, as the dev server adds its own scripts. */
export default defineNuxtModule((_, nuxt) => {
  nuxt.hook('nitro:init', (nitro) => {
    nitro.hooks.hook('prerender:done', async () => {
      const html = await readFile(`${nitro.options.output.publicDir}/index.html`, 'utf8')
      const policy = [
        "default-src 'self'",
        // Cloudflare adds its Web Analytics to the pages of some visitors
        `script-src 'self' https://static.cloudflareinsights.com ${inlineScriptHashes(html).join(' ')}`,
        // the picture of the logged-in admin comes from Google
        "img-src 'self' data: https://*.googleusercontent.com",
        "object-src 'none'",
        "base-uri 'none'",
        "form-action 'self'",
        "frame-ancestors 'none'",
      ].join('; ')
      // the first for files, the second for what the Worker answers
      for (const rules of [
        nitro.options.routeRules,
        nitro.options.runtimeConfig.nitro?.routeRules,
      ]) {
        const headers = rules?.['/**']?.headers
        if (!headers) throw new Error('No headers to add the content security policy to')
        headers['content-security-policy'] = policy
      }
    })
  })
})
