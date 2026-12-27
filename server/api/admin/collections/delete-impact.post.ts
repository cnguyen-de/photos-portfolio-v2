export default defineEventHandler(async (event) => {
  const ids = await readIds(event)
  return { photos: await countLostPhotos(useDb(event), ids) }
})
