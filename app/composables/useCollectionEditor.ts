import type { InjectionKey, Ref } from 'vue'
import type { CollectionDto } from '#shared/types/api'

// The server cannot read HEIC. Naming the formats makes iPhones convert their photos to JPEG.
const ACCEPTED = 'image/jpeg,image/png,image/webp,image/avif,image/gif,image/tiff'

export type CollectionEditor = ReturnType<typeof createEditor>
const editorKey: InjectionKey<CollectionEditor> = Symbol('collection editor')

function createEditor(collection: Ref<CollectionDto | undefined>) {
  const { t } = useI18n()
  const { toast } = useToast()
  const { run } = useAdminAction()
  const { finished, add } = useUploads()

  const selected = ref<string[]>([])
  /** The one dialog that is open, with the photos it is about. */
  const dialog = ref<
    { kind: 'photo' | 'addTo' | 'remove' | 'deleteAll'; ids: string[] } | { kind: 'choose' } | null
  >(null)

  const id = computed(() => collection.value?.id ?? '')
  const ids = computed(() => collection.value?.photos.map((photo) => photo.id) ?? [])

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

  function toggle(photoId: string) {
    selected.value = selected.value.includes(photoId)
      ? selected.value.filter((item) => item !== photoId)
      : [...selected.value, photoId]
  }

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
    const order = ids.value.filter((item) => item !== photoId)
    order.splice(index, 0, photoId)
    return setOrder(order)
  }

  async function toFront(photoIds: string[]) {
    if (!(await setOrder([...new Set([...photoIds, ...ids.value])]))) return
    selected.value = []
    toast(t('admin.saved'))
  }

  async function finishRemoval(url: string, photoIds: string[]) {
    dialog.value = null
    if (!(await post(url, { ids: photoIds }))) return
    toast(t('album.photoDeleted', photoIds.length))
    selected.value = []
    await reload()
  }

  function pickFiles() {
    const input = document.createElement('input')
    input.type = 'file'
    input.multiple = true
    input.accept = ACCEPTED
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
    toFront,
    pickFiles,
    addFiles: (files: File[]) => add(id.value, files),
    remove: (photoIds: string[]) =>
      finishRemoval(`/api/admin/collections/${id.value}/remove`, photoIds),
    deleteAll: (photoIds: string[]) => finishRemoval('/api/admin/photos/delete', photoIds),
  }
}

/** Call once per page. Everything below the page can then edit the collection it shows. */
export function useCollectionEditor(collection: Ref<CollectionDto | undefined>) {
  const editor = createEditor(collection)
  provide(editorKey, editor)
  return editor
}

export const injectCollectionEditor = () => inject(editorKey, null)
