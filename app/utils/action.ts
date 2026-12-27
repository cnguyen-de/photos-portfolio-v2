import type { IconName } from '~/components/AppIcon.vue'

/** One entry in the dock or in a photo's or album's menu. */
export interface Action {
  label: string
  icon: IconName
  danger?: boolean
  /** Only in the menu behind "More", never as a button of the dock. */
  inMenu?: boolean
  href?: string
  run?: () => unknown
}
