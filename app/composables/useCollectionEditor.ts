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
    | {
        kind: 'photo' | 'describe' | 'addTo' | 'toSection' | 'newSection' | 'remove' | 'deleteAll'
        ids: string[]
      }
    | { kind: 'choose'; sectionId?: string }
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

  function post(url: string, body: Record<string, unknown>) {
    return enqueue(() => run(() => $fetch(url, { method: 'POST', body })))
  }

  const photoOf = (photoId: string) =>
    collection.value?.photos.find((photo) => photo.id === photoId)
  const sectionOf = (photoId: string) => photoOf(photoId)?.sectionId ?? null
  /** The photos of the section that a photo is in, or all that are in none. */
  const around = (photoId: string) => {
    const sectionId = sectionOf(photoId)
    return ids.value.filter((item) => sectionOf(item) === sectionId)
  }

  /** Changes the order, and with `into` also the section of the moving photos. */
  async function setOrder(order: string[], into?: { ids: string[]; sectionId: string | null }) {
    const current = collection.value
    if (!current) return false
    const move = into?.ids.some((item) => sectionOf(item) !== into.sectionId) ? into : undefined
    for (const item of move?.ids ?? []) photoOf(item)!.sectionId = move!.sectionId
    const byId = new Map(current.photos.map((photo) => [photo.id, photo]))
    const photos = bySection(
      order.flatMap((item) => byId.get(item) ?? []),
      current.sections
    )
    collection.value = { ...current, photos }
    edits++
    const ok = await post(`/api/admin/collections/${id.value}/order`, { ids: ids.value, move })
    if (!ok) await reload()
    return ok
  }

  /** `index` counts within the section of the photo. */
  function moveTo(photoId: string, index: number) {
    const near = around(photoId)
    const others = ids.value.filter((item) => !near.includes(item))
    return setOrder([...moveItem(near, photoId, index), ...others])
  }

  /** Moves photos next to another one and into its section, all of them if several are selected. */
  async function moveNextTo(photoIds: string[], onto: string, behind = false) {
    if (photoIds.includes(onto)) return
    const order = moveItems(ids.value, photoIds, onto, behind)
    await setOrder(order, { ids: photoIds, sectionId: sectionOf(onto) })
  }

  /** Moves photos to the end of a section, or behind the photos without one. */
  async function moveToSection(photoIds: string[], sectionId: string | null) {
    const moving = ids.value.filter((item) => photoIds.includes(item))
    const others = ids.value.filter((item) => !photoIds.includes(item))
    if (!(await setOrder([...others, ...moving], { ids: moving, sectionId }))) return
    selected.value = []
    const section = collection.value?.sections.find((item) => item.id === sectionId)
    toast(section ? t('admin.movedTo', { name: section.title }) : t('admin.saved'))
  }

  async function moveSection(sectionId: string, index: number) {
    const current = collection.value
    if (!current) return
    const order = moveItem(
      current.sections.map((section) => section.id),
      sectionId,
      index
    )
    const sections = order.map((item) => current.sections.find((section) => section.id === item)!)
    collection.value = { ...current, sections, photos: bySection(current.photos, sections) }
    edits++
    const ok = await post(`/api/admin/collections/${id.value}/sections/order`, { ids: order })
    if (!ok) await reload()
  }

  async function deleteSection(sectionId: string) {
    const url = `/api/admin/sections/${sectionId}`
    if (!(await enqueue(() => run(() => $fetch(url, { method: 'DELETE' }))))) return
    if (await reload()) toast(t('admin.sectionDeleted'))
  }

  /** Dragging one of the selected photos takes the others along. */
  const together = (photoId: string) =>
    selected.value.includes(photoId) ? selected.value : [photoId]
  // one for the whole page, so that photos can be dragged from one section into another
  const drag = useDragOrder(
    ids,
    (photoId, onto, behind) => moveNextTo(together(photoId), onto, behind),
    {
      takes: (photoId, sectionId) => sectionOf(photoId) !== sectionId,
      move: (photoId, sectionId) => moveToSection(together(photoId), sectionId),
    }
  )
  const isDragged = (photoId: string) =>
    !!drag.dragged.value && together(drag.dragged.value).includes(photoId)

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

  function pickFiles(sectionId?: string) {
    const input = document.createElement('input')
    input.type = 'file'
    input.multiple = true
    input.accept = UPLOAD_TYPES.join()
    input.onchange = () => add(id.value, input.files ?? [], sectionId)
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
    moveToSection,
    moveSection,
    deleteSection,
    sectionOf,
    around,
    drag,
    isDragged,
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
