export default defineEventHandler(async (event) => {
  const text = await readValidatedBody(event, textBody.parse)
  if (!(await updateSection(useDb(event), routeId(event), text))) throw notFound()
  return { ok: true }
})
