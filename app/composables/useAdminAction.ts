export function useAdminAction() {
  const { toast } = useToast()
  const { t } = useI18n()
  const { fetch: fetchSession } = useUserSession()

  async function fail(status?: number) {
    if (status !== 401) return toast(t('common.error'))
    await fetchSession()
    await navigateTo('/login')
  }

  async function run(action: () => Promise<unknown>) {
    try {
      await action()
      return true
    } catch (error) {
      await fail((error as { statusCode?: number }).statusCode)
      return false
    }
  }

  return { run, fail }
}
