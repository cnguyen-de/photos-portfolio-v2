export default defineEventHandler(async (event) => {
  const { ids } = await readValidatedBody(event, idsBody.parse)
  return { photos: await countRemovalLoss(useDb(event), await requireCollection(event), ids) }
})
