export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, 'id')!
  const [info, file] = await Promise.all([
    getPhotoInfo(useDb(event), id),
    useBindings(event).PHOTOS.get(photoKey(id, 'original')),
  ])
  if (!info || !file) throw notFound()
  setHeaders(event, {
    'content-type': 'application/octet-stream',
    'content-length': file.size,
    'content-disposition': `attachment; filename*=UTF-8''${encodeURIComponent(info.name)}`,
  })
  return file.body
})
