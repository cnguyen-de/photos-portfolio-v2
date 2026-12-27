import type { SectionDto } from '#shared/types/api'
import { slugify } from '../../shared/utils/slug'

/** What follows the # in the link of each section: its title, with a number if that is taken. */
export function sectionAnchors(sections: Pick<SectionDto, 'id' | 'title'>[]) {
  // the page itself uses this one, see app.vue
  const taken = new Set(['content'])
  return new Map(
    sections.map(({ id, title }) => {
      const name = slugify(title)
      let anchor = name
      for (let n = 2; taken.has(anchor); n++) anchor = `${name}-${n}`
      taken.add(anchor)
      return [id, anchor]
    })
  )
}
