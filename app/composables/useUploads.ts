export type UploadFailure = 'format' | 'tooLarge' | 'offline' | 'other'

type UploadState =
  | { status: 'queued' }
  | { status: 'uploading'; progress: number }
  | { status: 'failed'; reason: UploadFailure }

export interface Upload {
  id: number
  collectionId: string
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
let nextId = 0
let guarded = false

export function useUploads() {
  const { fail } = useAdminAction()

  if (!guarded) {
    guarded = true
    window.addEventListener('beforeunload', (event) => {
      if (uploads.value.some((upload) => upload.state.status !== 'failed')) event.preventDefault()
    })
  }

  function send(upload: Upload) {
    upload.state = { status: 'uploading', progress: 0 }
    const xhr = new XMLHttpRequest()
    const collection = encodeURIComponent(upload.collectionId)
    const name = encodeURIComponent(upload.file.name.slice(0, 300))
    xhr.open('POST', `/api/admin/collections/${collection}/upload?name=${name}`)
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
        finished.value[upload.collectionId] = (finished.value[upload.collectionId] ?? 0) + 1
      } else {
        upload.state = { status: 'failed', reason: REASONS[xhr.status] ?? 'other' }
        if (xhr.status === 401) fail(401)
      }
      pump()
    }
    xhr.send(upload.file)
  }

  function pump() {
    let active = uploads.value.filter((upload) => upload.state.status === 'uploading').length
    for (const upload of uploads.value) {
      if (active >= PARALLEL) return
      if (upload.state.status !== 'queued') continue
      send(upload)
      active++
    }
  }

  function add(collectionId: string, files: Iterable<File>) {
    for (const file of files) {
      const reason = refuse(file)
      const state: UploadState = reason ? { status: 'failed', reason } : { status: 'queued' }
      uploads.value.push({ id: ++nextId, collectionId, file, state })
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

  return { uploads, finished, add, retry, dismiss }
}
