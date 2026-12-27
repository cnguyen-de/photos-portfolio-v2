export default defineEventHandler(async (event) => {
  const { ids } = await readValidatedBody(event, idsBody.parse)
  await setSectionOrder(useDb(event), await requireAlbum(event), ids)
  return { ok: true }
})
