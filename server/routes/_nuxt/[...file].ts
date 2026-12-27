/**
 * Only runs for files of the app that do not exist. Right after a deploy a browser can ask for one
 * that has not arrived everywhere yet, and must not remember that answer.
 */
export default defineEventHandler((event) => {
  setResponseStatus(event, 404)
  setHeader(event, 'cache-control', 'no-store')
  return 'Not found'
})
