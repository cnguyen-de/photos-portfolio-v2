import type { CollectionDto } from '#shared/types/api'

/** The slideshow and the gallery have translated names. Albums carry their own title. */
export function usePlaceName() {
  const { t } = useI18n()
  return ({ kind, title }: Pick<CollectionDto, 'kind' | 'title'>) =>
    ({ homepage: t('admin.slideshow'), gallery: t('nav.gallery'), album: title })[kind]
}
