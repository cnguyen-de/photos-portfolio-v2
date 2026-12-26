import type { AlbumSummaryDto } from '#shared/types/api'

/** Moves albums on screen at once and saves the order behind it. */
export function useAlbumOrder(
  albums: Ref<AlbumSummaryDto[] | undefined>,
  reload: () => Promise<unknown>
) {
  const { run } = useAdminAction()
  // One after another, so an older order can never overwrite a newer one.
  let queue: Promise<unknown> = Promise.resolve()

  return function moveTo(id: string, index: number) {
    const byId = new Map((albums.value ?? []).map((album) => [album.id, album]))
    const ids = moveItem([...byId.keys()], id, index)
    albums.value = ids.map((item) => byId.get(item)!)
    queue = queue.then(async () => {
      const saved = await run(() =>
        $fetch('/api/admin/collections/order', { method: 'POST', body: { ids } })
      )
      if (!saved) await reload()
    })
  }
}
