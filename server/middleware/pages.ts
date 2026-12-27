/** Every path without a file or a route gets the page of the app, but pages can only be read. */
export default defineEventHandler((event) => {
  if (event.path.startsWith('/api/') || ['GET', 'HEAD'].includes(event.method)) return
  throw createError({ statusCode: 405, statusMessage: 'Method not allowed' })
})
