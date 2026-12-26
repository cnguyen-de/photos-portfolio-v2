export default defineEventHandler(async (event) => {
  const { ids } = await readValidatedBody(event, idsBody.parse)
  const unused = await removePhotos(useDb(event), await requireCollection(event), ids)
  await removePhotoFiles(useBindings(event), unused)
  return { ok: true }
})
