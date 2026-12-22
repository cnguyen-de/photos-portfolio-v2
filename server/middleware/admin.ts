export default defineEventHandler(async (event) => {
  if (!event.path.startsWith('/api/admin')) return
  const { user } = await requireUserSession(event)
  if (!isAdminEmail(user.email, useRuntimeConfig(event).adminEmails)) {
    throw createError({ statusCode: 403, statusMessage: 'Not an admin' })
  }
})
