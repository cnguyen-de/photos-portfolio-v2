export default defineEventHandler(async (event) => {
  const ids = await readIds(event)
  await setSectionOrder(useDb(event), await requireAlbum(event), ids)
  return { ok: true }
})
