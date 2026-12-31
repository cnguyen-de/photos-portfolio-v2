export default defineEventHandler(async (event) => {
  const load = () => listAlbums(useDb(event))
  if (await isAdmin(event)) return load()
  return forVisitors(event, 'albums', async () =>
    (await load()).filter((album) => album.photoCount > 0)
  )
})
