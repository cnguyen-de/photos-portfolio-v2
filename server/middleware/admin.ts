export default defineEventHandler(async (event) => {
  if (!event.path.startsWith('/api/admin')) return
  await requireUserSession(event)
  if (!(await isAdmin(event))) {
    throw createError({ statusCode: 403, statusMessage: 'Not an admin' })
  }
})
