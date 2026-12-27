export type UploadFailure = 'format' | 'tooLarge' | 'offline' | 'other'

type UploadState =
  | { status: 'queued' }
  | { status: 'uploading'; progress: number }
  | { status: 'failed'; reason: UploadFailure }

export interface Upload {
  id: number
  collectionId: string
  sectionId?: string
  file: File
  state: UploadState
}

const PARALLEL = 2

/** What the server would refuse anyway. Some systems give HEIC files no type, so it decides then. */
function refuse(file: File): UploadFailure | undefined {
  if (file.type && !UPLOAD_TYPES.includes(file.type)) return 'format'
  if (file.size > MAX_UPLOAD_BYTES) return 'tooLarge'
}

const REASONS: Record<number, UploadFailure> = { 0: 'offline', 413: 'tooLarge', 415: 'format' }

const uploads = ref<Upload[]>([])
const finished = ref<Record<string, number>>({})
/** Of the photos that are on their way together, how many have arrived. */
const done = ref(0)
let nextId = 0
let guarded = false

const active = computed(() => uploads.value.filter((upload) => upload.state.status !== 'failed'))
const total = computed(() => done.value + active.value.length)
/** From 0 to 1, over all photos that are on their way. */
const progress = computed(() => {
  const partly = active.value.map(({ state }) =>
    state.status === 'uploading' ? state.progress / 100 : 0
  )
  return partly.reduce((sum, part) => sum + part, done.value) / (total.value || 1)
})

/** Worth another try, because the photo itself is fine. */
export const canRetry = ({ state }: Upload) =>
  state.status === 'failed' && (state.reason === 'offline' || state.reason === 'other')

export function useUploads() {
  const { t } = useI18n()
  const { toast } = useToast()
  const { fail } = useAdminAction()

  if (!guarded) {
    guarded = true
    window.addEventListener('beforeunload', (event) => {
      if (active.value.length) event.preventDefault()
    })
  }

  function send(upload: Upload) {
    upload.state = { status: 'uploading', progress: 0 }
    const xhr = new XMLHttpRequest()
    const collection = encodeURIComponent(upload.collectionId)
    const name = encodeURIComponent(upload.file.name.slice(0, 300))
    const section = upload.sectionId ? `&section=${upload.sectionId}` : ''
    xhr.open('POST', `/api/admin/collections/${collection}/upload?name=${name}${section}`)
    xhr.setRequestHeader('content-type', 'application/octet-stream')
    xhr.upload.onprogress = (event) => {
      if (!event.lengthComputable) return
      upload.state = {
        status: 'uploading',
        progress: Math.round((event.loaded / event.total) * 100),
      }
    }
    xhr.onloadend = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        dismiss(upload.id)
        done.value++
        finished.value[upload.collectionId] = (finished.value[upload.collectionId] ?? 0) + 1
      } else {
        upload.state = { status: 'failed', reason: REASONS[xhr.status] ?? 'other' }
        if (xhr.status === 401) fail(401)
      }
      pump()
      if (active.value.length || !done.value) return
      toast(t('admin.uploaded', done.value))
      done.value = 0
    }
    xhr.send(upload.file)
  }

  function pump() {
    let running = active.value.filter((upload) => upload.state.status === 'uploading').length
    for (const upload of uploads.value) {
      if (running >= PARALLEL) return
      if (upload.state.status !== 'queued') continue
      send(upload)
      running++
    }
  }

  function add(collectionId: string, files: Iterable<File>, sectionId?: string) {
    for (const file of files) {
      const reason = refuse(file)
      const state: UploadState = reason ? { status: 'failed', reason } : { status: 'queued' }
      uploads.value.push({ id: ++nextId, collectionId, sectionId, file, state })
    }
    pump()
  }

  function retry(id: number) {
    const upload = uploads.value.find((item) => item.id === id)
    if (upload?.state.status !== 'failed') return
    upload.state = { status: 'queued' }
    pump()
  }

  function dismiss(id: number) {
    uploads.value = uploads.value.filter((upload) => upload.id !== id)
  }

  return { uploads, active, done, total, progress, finished, add, retry, dismiss }
}
