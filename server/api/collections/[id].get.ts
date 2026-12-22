export default defineEventHandler((event) => {
  const collection = getCollection(useDb(), getRouterParam(event, 'id')!, readVisitor(event))
  if (!collection) throw notFound()
  return collection
})
