/** Changes the language without JavaScript and returns to the page the visitor came from. */
export default defineEventHandler((event) => {
  const code = getRouterParam(event, 'code')!
  if (!['en', 'de', 'vi'].includes(code)) throw notFound()
  setCookie(event, 'language', code, { path: '/', maxAge: 60 * 60 * 24 * 365, sameSite: 'lax' })
  const from = URL.parse(getHeader(event, 'referer') ?? '')
  // only the path is used, and a leading "//" would point to another site
  const back = from ? from.pathname.replace(/^\/+/, '/') + from.search : '/'
  return sendRedirect(event, back)
})
