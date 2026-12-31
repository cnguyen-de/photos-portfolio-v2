export default defineEventHandler(async (event) => {
  const id = routeId(event)
  const load = () => getCollection(useDb(event), id)
  const collection = (await isAdmin(event))
    ? await load()
    : await forVisitors(event, `collections/${encodeURIComponent(id)}`, async () => {
        const all = await load()
        return all && asVisitorSees(all)
      })
  if (!collection) throw notFound()
  return { ...collection, photos: await addOwnLikes(event, collection.photos) }
})
