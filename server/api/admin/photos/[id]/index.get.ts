export default defineEventHandler(async (event) => {
  const info = await getPhotoInfo(useDb(event), getRouterParam(event, 'id')!)
  if (!info) throw notFound()
  return info
})
