export function moveItem(ids: string[], id: string, index: number) {
  const moved = ids.filter((item) => item !== id)
  moved.splice(index, 0, id)
  return moved
}
