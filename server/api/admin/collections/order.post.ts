export default defineEventHandler(async (event) => {
  const ids = await readIds(event)
  await setAlbumOrder(useDb(event), ids)
  return { ok: true }
})
