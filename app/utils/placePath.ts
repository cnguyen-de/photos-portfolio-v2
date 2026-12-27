import type { CollectionKind } from '#shared/types/api'

/** The page that shows a collection. */
export const placePath = ({ kind, slug }: { kind: CollectionKind; slug?: string }) =>
  ({ homepage: '/', gallery: '/gallery', album: `/albums/${slug}` })[kind]
