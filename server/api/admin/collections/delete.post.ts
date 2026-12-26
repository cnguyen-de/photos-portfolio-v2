export default defineEventHandler(async (event) => {
  const { ids } = await readValidatedBody(event, idsBody.parse)
  await removePhotoFiles(useBindings(event), await deleteAlbums(useDb(event), ids))
  return { ok: true }
})
