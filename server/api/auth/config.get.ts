export default defineEventHandler((event) => {
  const { clientId, clientSecret } = useRuntimeConfig(event).oauth.google
  return { google: Boolean(clientId && clientSecret) }
})
