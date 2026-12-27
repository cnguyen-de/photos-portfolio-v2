import type { RouteLocationRaw } from 'vue-router'

interface Toast {
  id: number
  text: string
  /** Leads to what the message is about. */
  link?: { to: RouteLocationRaw; label: string }
}

let nextId = 0

export function useToast() {
  const toasts = useState<Toast[]>('toasts', () => [])
  function toast(text: string, link?: Toast['link']) {
    const id = ++nextId
    toasts.value.push({ id, text, link })
    setTimeout(() => dismiss(id), 6000)
  }
  function dismiss(id: number) {
    toasts.value = toasts.value.filter((item) => item.id !== id)
  }
  return { toasts, toast, dismiss }
}
