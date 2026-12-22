export default defineEventHandler(async (event) => {
  const { ids } = await readValidatedBody(event, idsBody.parse)
  addPhotos(useDb(), requireCollection(event).id, ids)
  return { ok: true }
})
