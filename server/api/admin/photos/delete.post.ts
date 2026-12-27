export default defineEventHandler(async (event) => {
  const ids = await readIds(event)
  await removePhotoFiles(useBindings(event), await deletePhotos(useDb(event), ids))
  return { ok: true }
})
