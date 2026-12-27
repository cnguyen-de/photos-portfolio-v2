import type { AlbumSummaryDto } from '#shared/types/api'

/** Moves albums on screen at once and saves the order behind it. */
export function useAlbumOrder(albums: Ref<AlbumSummaryDto[] | undefined>) {
  const { reload, save } = useSaveQueue(
    () => $fetch<AlbumSummaryDto[]>('/api/albums'),
    (fresh) => (albums.value = fresh)
  )

  function moveTo(id: string, index: number) {
    const byId = new Map((albums.value ?? []).map((album) => [album.id, album]))
    const ids = moveItem([...byId.keys()], id, index)
    albums.value = ids.map((item) => byId.get(item)!)
    return save(() => $fetch('/api/admin/collections/order', { method: 'POST', body: { ids } }))
  }

  return { moveTo, reload }
}
