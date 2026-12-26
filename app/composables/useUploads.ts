type UploadState =
  | { status: 'queued' }
  | { status: 'uploading'; progress: number }
  | { status: 'failed' }

export interface Upload {
  id: number
  collectionId: string
  file: File
  state: UploadState
}

const PARALLEL = 2

const uploads = ref<Upload[]>([])
const finished = ref<Record<string, number>>({})
let nextId = 0
let guarded = false

export function useUploads() {
  const { toast } = useToast()
  const { t } = useI18n()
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
        upload.state = { status: 'failed' }
        if (xhr.status === 401) fail(401)
        else toast(t('album.uploadFailed', { name: upload.file.name }))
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
      if (file.size > MAX_UPLOAD_BYTES) {
        toast(t('album.tooLarge', { name: file.name, limit: MAX_UPLOAD_BYTES / 1_000_000 }))
        continue
      }
      uploads.value.push({ id: ++nextId, collectionId, file, state: { status: 'queued' } })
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
