/** The photos stay in the album. */
export default defineEventHandler(async (event) => {
  if (!(await deleteSection(useDb(event), routeId(event)))) throw notFound()
  return { ok: true }
})
