/**
 * Lets files be dropped anywhere on the page. Without it the browser would leave the site and open
 * the file. `drop` gets the files and what they were dropped on.
 */
export function useFileDrop(drop: (files: File[], onto: Element | null) => unknown) {
  const { tools } = useAdminTools()
  /** What the files are over right now. */
  const over = shallowRef<Element | null>(null)

  const hasFiles = (event: DragEvent) => event.dataTransfer?.types.includes('Files') ?? false
  const elementOf = (event: DragEvent) => (event.target instanceof Element ? event.target : null)

  function onDragOver(event: DragEvent) {
    if (!tools.value || !hasFiles(event)) return
    event.preventDefault()
    over.value = elementOf(event)
  }

  function onDragLeave(event: DragEvent) {
    if (!event.relatedTarget) over.value = null
  }

  function onDrop(event: DragEvent) {
    over.value = null
    if (!tools.value || !hasFiles(event)) return
    event.preventDefault()
    drop([...(event.dataTransfer?.files ?? [])], elementOf(event))
  }

  onMounted(() => {
    window.addEventListener('dragover', onDragOver)
    window.addEventListener('dragleave', onDragLeave)
    window.addEventListener('drop', onDrop)
  })
  onBeforeUnmount(() => {
    window.removeEventListener('dragover', onDragOver)
    window.removeEventListener('dragleave', onDragLeave)
    window.removeEventListener('drop', onDrop)
  })

  return { over }
}
