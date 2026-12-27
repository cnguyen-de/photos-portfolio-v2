export default defineEventHandler(async (event) => {
  const ids = await readIds(event)
  return { photos: await countRemovalLoss(useDb(event), await requireCollection(event), ids) }
})
