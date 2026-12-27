const body = textBody.pick({ description: true })

export default defineEventHandler(async (event) => {
  const patch = await readValidatedBody(event, body.parse)
  if (!(await updatePhoto(useDb(event), routeId(event), patch))) throw notFound()
  return { ok: true }
})
