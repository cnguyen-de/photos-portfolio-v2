export default defineEventHandler(async (event) => {
  const { user } = await requireUserSession(event)
  return getLikeNews(useDb(event), user.email)
})
