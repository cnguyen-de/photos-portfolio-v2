import { sendRedirect, useRuntimeConfig } from 'nuxt/server'
import { z } from 'zod'

const googleUser = z.object({
  email: z.email(),
  email_verified: z.literal(true),
  name: z.string().default(''),
  picture: z.string().default(''),
})

export default defineOAuthGoogleEventHandler({
  config: { scope: ['openid', 'email', 'profile'] },
  async onSuccess(event, { user }) {
    const parsed = googleUser.safeParse(user)
    if (!parsed.success) return sendRedirect(event, '/login?error=loginFailed')
    const { email, name, picture } = parsed.data
    if (!isAdminEmail(email, useRuntimeConfig().adminEmails)) {
      return sendRedirect(event, '/login?error=notAdmin')
    }
    await setUserSession(event, { user: { email, name: name || email, picture } })
    return sendRedirect(event, '/')
  },
  onError(event, error) {
    console.error('Google login failed', error)
    return sendRedirect(event, '/login?error=loginFailed')
  },
})
