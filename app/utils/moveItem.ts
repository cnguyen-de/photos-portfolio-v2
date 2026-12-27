export function moveItem(ids: string[], id: string, index: number) {
  const moved = ids.filter((item) => item !== id)
  moved.splice(index, 0, id)
  return moved
}

/** Puts some items next to each other in front of another one, or behind it. */
export function moveItems(ids: string[], moving: string[], onto: string, behind = false) {
  if (moving.includes(onto)) return ids
  const rest = ids.filter((item) => !moving.includes(item))
  rest.splice(rest.indexOf(onto) + (behind ? 1 : 0), 0, ...ids.filter((id) => moving.includes(id)))
  return rest
}
