import type { IconName } from '~/components/AppIcon.vue'

/** One entry in the dock or in a photo's or album's menu. */
export interface Action {
  label: string
  icon: IconName
  danger?: boolean
  href?: string
  run?: () => unknown
}
