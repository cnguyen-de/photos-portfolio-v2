const NAME = 'photo'

let named: HTMLElement | null = null

/** True while the viewer opens or closes with a morph, which replaces its fade. */
export const morphing = ref(false)

const canMorph = () =>
  'startViewTransition' in document &&
  !window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** A photo that flies in from far outside the screen only distracts. */
export function inView(element?: HTMLElement | null) {
  const box = element?.getBoundingClientRect()
  return box && box.bottom > 0 && box.top < window.innerHeight ? element : null
}

/**
 * Marks the photo that grows or shrinks into its counterpart during the next view transition. The
 * browser gives up when two elements have the name, so the last one always loses it.
 */
export function nameForMorph(element?: HTMLElement | null) {
  named?.style.removeProperty('view-transition-name')
  named = element ?? null
  named?.style.setProperty('view-transition-name', NAME)
}

/** The photo on the cover that was clicked, which the next page continues with. */
export const morphingCover = () => named?.dataset.cover

export const thumbnailOf = (photoId: string) =>
  document.querySelector<HTMLElement>(`#content [data-photo="${CSS.escape(photoId)}"]`)

/** Runs a change of the page as one movement from a photo to its counterpart, where supported. */
export async function morph(
  change: () => unknown,
  { from, to }: { from?: HTMLElement | null; to?: () => HTMLElement | null } = {}
) {
  if (!canMorph()) return void (await change())
  nameForMorph(inView(from))
  morphing.value = true
  const transition = document.startViewTransition(async () => {
    nameForMorph(null)
    await change()
    await nextTick()
    nameForMorph(inView(to?.()))
  })
  // rejects when the browser skips the movement; the change itself has still happened
  transition.ready.catch(() => {})
  await transition.updateCallbackDone.finally(() => (morphing.value = false))
  void transition.finished.finally(() => nameForMorph(null))
}
