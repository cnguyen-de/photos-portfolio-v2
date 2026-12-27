/** How many photos would be deleted for good, once the server has counted them. */
export function useLostPhotos(url: string, ids: string[], onFailed: () => void) {
  const { run } = useAdminAction()
  const lost = ref<number>()
  onMounted(async () => {
    const ok = await run(async () => {
      lost.value = (await $fetch<{ photos: number }>(url, { method: 'POST', body: { ids } })).photos
    })
    if (!ok) onFailed()
  })
  return lost
}
