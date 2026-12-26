const YEAR = 60 * 60 * 24 * 365

const dark = ref(false)
let device: MediaQueryList | undefined

function apply() {
  const chosen = /\btheme=(dark|light)/.exec(document.cookie)?.[1]
  dark.value = chosen ? chosen === 'dark' : device!.matches
  document.documentElement.dataset.theme = dark.value ? 'dark' : 'light'
}

/**
 * Follows the device until the visitor picks the other look, and again once both agree. The script
 * in nuxt.config.ts does the same before the first paint.
 */
export function useTheme() {
  if (!device) {
    device = window.matchMedia('(prefers-color-scheme: dark)')
    device.addEventListener('change', apply)
    apply()
  }

  function toggle() {
    const wanted = !dark.value
    const maxAge = wanted === device!.matches ? 0 : YEAR
    document.cookie = `theme=${wanted ? 'dark' : 'light'}; path=/; max-age=${maxAge}; samesite=lax`
    apply()
  }

  return { dark, toggle }
}
