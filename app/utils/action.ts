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

type Direction = Pick<Action, 'label' | 'icon'>

/** One step towards the start and one towards the end of a list, for something at place `at`. */
export const stepActions = (
  [back, forth]: [Direction, Direction],
  at: number,
  count: number,
  moveTo: (index: number) => unknown
): Action[] => [
  { ...back, stay: true, disabled: at <= 0, run: () => moveTo(at - 1) },
  { ...forth, stay: true, disabled: at >= count - 1, run: () => moveTo(at + 1) },
]
