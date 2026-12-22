import type { CollectionDto } from '#shared/types/api'

/** The homepage and gallery have translated names. Albums carry their own title. */
export function usePlaceName() {
  const { t } = useI18n()
  return ({ kind, title }: Pick<CollectionDto, 'kind' | 'title'>) =>
    kind === 'album' ? title : t(`nav.${kind}`)
}
