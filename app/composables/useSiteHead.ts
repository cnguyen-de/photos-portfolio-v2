const SITE = 'Bich Bui Photos'

/** For the two roots of the app, the normal pages and the error page. */
export function useSiteHead() {
  const { locale } = useI18n()
  const { dark } = useTheme()
  useHead({
    htmlAttrs: { lang: locale },
    // the colour of the browser's own bars, the same as --color-paper
    meta: [{ name: 'theme-color', content: () => (dark.value ? '#1b1b1a' : '#ffffff') }],
    // until a page has set its title, the one of the site stands alone
    titleTemplate: (title) => (title && title !== SITE ? `${title} · ${SITE}` : SITE),
  })
}
