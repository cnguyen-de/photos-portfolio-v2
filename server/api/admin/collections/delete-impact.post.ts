export default defineEventHandler(async (event) => {
  const { ids } = await readValidatedBody(event, idsBody.parse)
  return { photos: await countLostPhotos(useDb(event), ids) }
})
