/** Opens the share sheet on phones and tablets, and copies the link everywhere else. */
export function useShare() {
  const { t } = useI18n()
  const { toast } = useToast()

  return async (url: string) => {
    if (navigator.share && window.matchMedia('(pointer: coarse)').matches) {
      // rejects when the visitor closes the share sheet, which is not an error
      await navigator.share({ url }).catch(() => {})
      return
    }
    try {
      await navigator.clipboard.writeText(url)
      toast(t('photo.linkCopied'))
    } catch {
      toast(t('common.error'))
    }
  }
}
