import type { InjectionKey, Ref } from 'vue'
import type { CollectionDto } from '#shared/types/api'

export type CollectionEditor = ReturnType<typeof createEditor>
const editorKey: InjectionKey<CollectionEditor> = Symbol('collection editor')

function createEditor(collection: Ref<CollectionDto | undefined>) {
  const { t } = useI18n()
  const { toast } = useToast()
  const { run } = useAdminAction()
  const { finished, add } = useUploads()

  /** The one dialog that is open, with the photos it is about. */
  const dialog = ref<
    | { kind: 'photo' | 'describe' | 'addTo' | 'remove' | 'deleteAll'; ids: string[] }
    | { kind: 'choose' }
    | null
  >(null)

  const id = computed(() => collection.value?.id ?? '')
  const ids = computed(() => collection.value?.photos.map((photo) => photo.id) ?? [])
  const { selected, toggle } = useSelection(ids)

  // Requests run one after another, so an older order can never overwrite a newer one.
  let queue: Promise<unknown> = Promise.resolve()
  let edits = 0
  function enqueue(task: () => Promise<boolean>) {
    const result = queue.then(task)
    queue = result
    return result
  }

  function reload(): Promise<boolean> {
    return enqueue(async () => {
      const before = edits
      let fresh: CollectionDto | undefined
      const ok = await run(async () => {
        fresh = await $fetch<CollectionDto>(`/api/collections/${id.value}`)
      })
      if (!fresh) return ok
      if (before !== edits) {
        // the answer is older than what is on screen; ask again once that has been saved
        void reload()
        return true
      }
      collection.value = fresh
      selected.value = selected.value.filter((item) => ids.value.includes(item))
      return true
    })
  }

  watch(() => finished.value[id.value], reload)

  function post(url: string, body: { ids: string[] }) {
    return enqueue(() => run(() => $fetch(url, { method: 'POST', body })))
  }

  async function setOrder(order: string[]) {
    const current = collection.value
    if (!current) return false
    const byId = new Map(current.photos.map((photo) => [photo.id, photo]))
    collection.value = { ...current, photos: order.flatMap((item) => byId.get(item) ?? []) }
    edits++
    const ok = await post(`/api/admin/collections/${id.value}/order`, { ids: order })
    if (!ok) await reload()
    return ok
  }

  function moveTo(photoId: string, index: number) {
    return setOrder(moveItem(ids.value, photoId, index))
  }

  /** Moves photos next to another one, all of them if several are selected. */
  function moveNextTo(photoIds: string[], onto: string, behind = false) {
    return setOrder(moveItems(ids.value, photoIds, onto, behind))
  }

  async function toFront(photoIds: string[]) {
    if (!(await setOrder([...new Set([...photoIds, ...ids.value])]))) return
    selected.value = []
    toast(t('admin.saved'))
  }

  async function useAsCover(coverId: string) {
    const url = `/api/admin/collections/${id.value}`
    const ok = await enqueue(() => run(() => $fetch(url, { method: 'PATCH', body: { coverId } })))
    if (!ok || !collection.value) return
    collection.value = { ...collection.value, coverId }
    toast(t('admin.saved'))
  }

  async function finishRemoval(url: string, photoIds: string[], message: string) {
    dialog.value = null
    if (!(await post(url, { ids: photoIds }))) return
    toast(t(message, photoIds.length))
    selected.value = []
    await reload()
  }

  function pickFiles() {
    const input = document.createElement('input')
    input.type = 'file'
    input.multiple = true
    input.accept = UPLOAD_TYPES.join()
    input.onchange = () => add(id.value, input.files ?? [])
    input.click()
  }

  return {
    collection,
    ids,
    selected,
    dialog,
    reload,
    toggle,
    moveTo,
    moveNextTo,
    toFront,
    useAsCover,
    pickFiles,
    addFiles: (files: File[]) => add(id.value, files),
    remove: (photoIds: string[]) =>
      finishRemoval(`/api/admin/collections/${id.value}/remove`, photoIds, 'album.photoRemoved'),
    deleteAll: (photoIds: string[]) =>
      finishRemoval('/api/admin/photos/delete', photoIds, 'album.photoDeleted'),
  }
}

/** Call once per page. Everything below the page can then edit the collection it shows. */
export function useCollectionEditor(collection: Ref<CollectionDto | undefined>) {
  const editor = createEditor(collection)
  provide(editorKey, editor)
  return editor
}

export const injectCollectionEditor = () => inject(editorKey, null)
