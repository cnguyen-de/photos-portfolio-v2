/** The photos stay in the album. */
export default defineEventHandler(async (event) => {
  if (!(await deleteSection(useDb(event), getRouterParam(event, 'id')!))) throw notFound()
  return { ok: true }
})
