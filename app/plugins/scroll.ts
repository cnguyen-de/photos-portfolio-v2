/** Adds to what Nuxt does on its own, so that a link can lead to a #section. */
export default defineNuxtPlugin((nuxtApp) => {
  const { options, currentRoute } = useRouter()

  nuxtApp.hooks.hookOnce('app:suspense:resolve', () => {
    // Nuxt looks for the section before the first page has its data, and finds nothing
    document.getElementById(currentRoute.value.hash.slice(1))?.scrollIntoView()

    // opening a photo from the link of a section must not jump back to the start of the section
    const scroll = options.scrollBehavior
    options.scrollBehavior = (to, from, saved) =>
      to.path === from.path && to.hash === from.hash ? false : scroll?.(to, from, saved)
  })
})
