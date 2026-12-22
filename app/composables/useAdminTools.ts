/** Editing tools show on the normal pages. The owner can hide them to see what visitors see. */
export function useAdminTools() {
  const { loggedIn } = useUserSession()
  const hidden = useCookie<boolean>('hide_tools', {
    default: () => false,
    sameSite: 'lax',
    maxAge: 60 * 60 * 24 * 365,
  })
  return {
    isAdmin: loggedIn,
    tools: computed(() => loggedIn.value && !hidden.value),
    setTools: (on: boolean) => (hidden.value = !on),
  }
}
