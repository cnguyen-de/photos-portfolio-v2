export default defineEventHandler(async (event) => {
  const { ids } = await readValidatedBody(event, idsBody.parse)
  await removeFiles(deleteAlbums(useDb(), ids))
  return { ok: true }
})
