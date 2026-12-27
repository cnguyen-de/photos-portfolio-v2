export default defineEventHandler(async (event) => {
  const { title, description } = await readValidatedBody(event, newTextBody.parse)
  setResponseStatus(event, 201)
  return createAlbum(useDb(event), title, description)
})
