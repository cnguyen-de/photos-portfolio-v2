/** Which tiles of a page are selected. `ids` is all of them, in the order on screen. */
export function useSelection(ids: Ref<string[]>) {
  const selected = ref<string[]>([])
  let last: string | undefined

  /** With `range`, everything between the tile before and this one, as with files on a computer. */
  function toggle(id: string, range = false) {
    const from = range && last !== undefined ? ids.value.indexOf(last) : -1
    const to = ids.value.indexOf(id)
    last = id
    if (from >= 0 && to >= 0) {
      const between = ids.value.slice(Math.min(from, to), Math.max(from, to) + 1)
      selected.value = [...new Set([...selected.value, ...between])]
    } else if (selected.value.includes(id)) {
      selected.value = selected.value.filter((item) => item !== id)
    } else {
      selected.value = [...selected.value, id]
    }
  }

  function onKeydown(event: KeyboardEvent) {
    // an open dialog or photo is closed first
    if (event.key !== 'Escape' || document.querySelector('dialog[open], [role=dialog]')) return
    selected.value = []
  }
  onMounted(() => window.addEventListener('keydown', onKeydown))
  onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown))

  return { selected, toggle }
}
