/**
 * Lets tiles be dragged onto each other. A tile dragged forwards lands behind the one it is dropped
 * on, and one dragged backwards in front of it, so that every place can be reached.
 */
export function useDragOrder(
  ids: Ref<string[]>,
  move: (id: string, onto: string, behind: boolean) => unknown
) {
  const dragged = ref<string | null>(null)
  const target = ref<string | null>(null)

  const isForward = (onto: string) =>
    ids.value.indexOf(dragged.value ?? '') < ids.value.indexOf(onto)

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
      if (!dragged.value) return
      event.preventDefault()
      if (dragged.value !== id) move(dragged.value, id, isForward(id))
      end()
    },
    onDragend: end,
  })

  /** A line where the tile will land. */
  const tileClass = (id: string) => {
    const here = target.value === id && dragged.value !== id
    return {
      'drop-before': here && !isForward(id),
      'drop-behind': here && isForward(id),
      'opacity-40': dragged.value === id,
    }
  }

  return { tile, tileClass, dragged }
}
