interface Toast {
  id: number
  text: string
}

let nextId = 0

export function useToast() {
  const toasts = useState<Toast[]>('toasts', () => [])
  function toast(text: string) {
    const id = ++nextId
    toasts.value.push({ id, text })
    setTimeout(() => {
      toasts.value = toasts.value.filter((item) => item.id !== id)
    }, 6000)
  }
  return { toasts, toast }
}
