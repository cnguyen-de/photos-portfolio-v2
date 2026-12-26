export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, 'id')!
  const collection = await getCollection(useDb(event), id, readVisitor(event))
  if (!collection) throw notFound()
  return collection
})
