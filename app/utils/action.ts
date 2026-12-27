import type { IconName } from '~/components/AppIcon.vue'

/** One entry in the dock or in a photo's or album's menu. */
export interface Action {
  label: string
  icon: IconName
  danger?: boolean
  /** Stays in its place, so that the entries around it do not move while the menu is open. */
  disabled?: boolean
  /** Only in the menu behind "More", never as a button of the dock. */
  inMenu?: boolean
  /** Leaves the menu open, for what is often done several times in a row. */
  stay?: boolean
  href?: string
  run?: () => unknown
}
