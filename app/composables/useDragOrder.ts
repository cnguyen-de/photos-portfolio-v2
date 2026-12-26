/** Lets tiles be dragged onto each other. `move` gets the tile and the one it was dropped on. */
export function useDragOrder(move: (id: string, onto: string) => unknown) {
  const dragged = ref<string | null>(null)
  const target = ref<string | null>(null)

  function end() {
    dragged.value = null
    target.value = null
  }

  /** Attributes and listeners for the element of one tile. */
  const tile = (id: string) => ({
    draggable: true,
    onDragstart(event: DragEvent) {
      event.dataTransfer?.setData('text/plain', id)
      dragged.value = id
    },
    onDragover(event: DragEvent) {
      if (!dragged.value) return
      event.preventDefault()
      target.value = id
    },
    onDrop(event: DragEvent) {
      event.preventDefault()
      if (dragged.value && dragged.value !== id) move(dragged.value, id)
      end()
    },
    onDragend: end,
  })

  const tileClass = (id: string) => ({
    'outline-bloom z-10 outline-6 outline-dashed': target.value === id && dragged.value !== id,
    'opacity-40': dragged.value === id,
  })

  return { tile, tileClass }
}
