export default defineEventHandler(async (event) => {
  const load = () => listFavourites(useDb(event))
  const photos = (await isAdmin(event))
    ? await load()
    : await forVisitors(event, 'favourites', load)
  return addOwnLikes(event, photos ?? [])
})
