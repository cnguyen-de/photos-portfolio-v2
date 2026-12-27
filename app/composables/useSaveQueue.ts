/**
 * For lists that change on screen at once and are saved behind it. Requests run one after another,
 * so an older change can never overwrite a newer one.
 */
export function useSaveQueue<T>(load: () => Promise<T>, show: (fresh: T) => void) {
  const { run } = useAdminAction()
  let queue: Promise<unknown> = Promise.resolve()
  let changes = 0

  function enqueue(action: () => Promise<unknown>) {
    const result = queue.then(() => run(action))
    queue = result
    return result
  }

  function reload(): Promise<boolean> {
    return enqueue(async () => {
      const before = changes
      const fresh = await load()
      // an answer from before a change would undo it on screen; ask again once that has been saved
      if (before === changes) show(fresh)
      else void reload()
    })
  }

  /** Saves a change that is on screen already. If that fails, the screen shows what is saved. */
  async function save(action: () => Promise<unknown>) {
    changes++
    const saved = await enqueue(action)
    if (!saved) await reload()
    return saved
  }

  return { enqueue, reload, save }
}
