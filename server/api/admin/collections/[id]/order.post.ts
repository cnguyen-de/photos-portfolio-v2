export default defineEventHandler(async (event) => {
  const { ids } = await readValidatedBody(event, idsBody.parse)
  await setOrder(useDb(event), await requireCollection(event), ids)
  return { ok: true }
})
