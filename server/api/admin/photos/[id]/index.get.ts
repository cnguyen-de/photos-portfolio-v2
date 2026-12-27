export default defineEventHandler(async (event) => {
  const info = await getPhotoInfo(useDb(event), routeId(event))
  if (!info) throw notFound()
  return info
})
