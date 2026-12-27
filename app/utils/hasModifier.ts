/** Combinations such as Alt and an arrow belong to the browser. */
export const hasModifier = (event: KeyboardEvent) => event.altKey || event.ctrlKey || event.metaKey
