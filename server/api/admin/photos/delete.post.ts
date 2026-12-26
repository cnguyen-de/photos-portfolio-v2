export default defineEventHandler(async (event) => {
  const { ids } = await readValidatedBody(event, idsBody.parse)
  await removePhotoFiles(useBindings(event), await deletePhotos(useDb(event), ids))
  return { ok: true }
})
