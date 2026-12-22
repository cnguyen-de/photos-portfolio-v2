export default defineEventHandler(async (event) => {
  const { ids } = await readValidatedBody(event, idsBody.parse)
  await removeFiles(deletePhotos(useDb(), ids))
  return { ok: true }
})
