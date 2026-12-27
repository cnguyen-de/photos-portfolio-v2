/** The order on the page: first the photos without a section, then section by section. */
export function bySection<T extends { sectionId: string | null }>(
  photos: T[],
  sections: { id: string }[]
) {
  const place = new Map(sections.map(({ id }, i) => [id, i]))
  const of = ({ sectionId }: T) => place.get(sectionId ?? '') ?? -1
  return photos.toSorted((a, b) => of(a) - of(b))
}
