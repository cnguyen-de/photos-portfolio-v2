const SITE = 'Bich Bui Photos'

/** For the two roots of the app, the normal pages and the error page. */
export function useSiteHead() {
  const { locale } = useI18n()
  useHead({
    htmlAttrs: { lang: locale },
    // until a page has set its title, the one of the site stands alone
    titleTemplate: (title) => (title && title !== SITE ? `${title} · ${SITE}` : SITE),
  })
}
