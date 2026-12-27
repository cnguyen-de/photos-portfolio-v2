import type { AlbumSummaryDto } from '#shared/types/api'

/** Moves albums on screen at once and saves the order behind it. */
export function useAlbumOrder(albums: Ref<AlbumSummaryDto[] | undefined>) {
  const { run } = useAdminAction()
  // One after another, so an older order can never overwrite a newer one.
  let queue: Promise<unknown> = Promise.resolve()
  let moves = 0

  /** Loads the albums again. An answer from before a move would undo it on screen. */
  function reload(): Promise<unknown> {
    queue = queue.then(async () => {
      const before = moves
      await run(async () => {
        const fresh = await $fetch<AlbumSummaryDto[]>('/api/albums')
        if (before === moves) albums.value = fresh
        else void reload()
      })
    })
    return queue
  }

  function moveTo(id: string, index: number) {
    const byId = new Map((albums.value ?? []).map((album) => [album.id, album]))
    const ids = moveItem([...byId.keys()], id, index)
    albums.value = ids.map((item) => byId.get(item)!)
    moves++
    queue = queue.then(async () => {
      const saved = await run(() =>
        $fetch('/api/admin/collections/order', { method: 'POST', body: { ids } })
      )
      if (!saved) void reload()
    })
  }

  return { moveTo, reload }
}
