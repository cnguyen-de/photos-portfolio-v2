export default defineEventHandler((event) => {
  const info = getPhotoInfo(useDb(), getRouterParam(event, 'id')!)
  if (!info) throw notFound()
  return info
})
