export default defineEventHandler(async (event) => {
  const id = routeId(event)
  const collection = await getCollection(useDb(event), id, readVisitor(event))
  if (!collection) throw notFound()
  return collection
})
