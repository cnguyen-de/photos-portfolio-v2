export default defineEventHandler(async (event) => {
  const ids = await readIds(event)
  const unused = await removePhotos(useDb(event), await requireCollection(event), ids)
  await removePhotoFiles(useBindings(event), unused)
  return { ok: true }
})
