const body = newTextBody.extend({ ids: idList.default([]) })

/** Adds a section at the end of an album and moves the given photos into it. */
export default defineEventHandler(async (event) => {
  const { ids, ...text } = await readValidatedBody(event, body.parse)
  const id = await createSection(useDb(event), await requireAlbum(event), text, ids)
  setResponseStatus(event, 201)
  return { id }
})
