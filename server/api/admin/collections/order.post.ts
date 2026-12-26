export default defineEventHandler(async (event) => {
  const { ids } = await readValidatedBody(event, idsBody.parse)
  await setAlbumOrder(useDb(event), ids)
  return { ok: true }
})
