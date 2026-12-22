export default defineEventHandler(async (event) => {
  const { ids } = await readValidatedBody(event, idsBody.parse)
  await removeFiles(removePhotos(useDb(), requireCollection(event).id, ids))
  return { ok: true }
})
