// Shared border-accent resolution for cards and containers (spec §3, §6.2)
// — identical algorithm the prototype duplicates between Card.jsx and
// Group.jsx (both read the same three branches), consolidated here once
// instead of copied per component. Returns a palette key, not a color:
// the element carries it as `data-accent` and styles/accents.css maps it
// to the (theme-aware) token.

import { isTask, type TaskField } from '../schema/node'
import type { ColorKey } from './colorKey'
import { resolveRecencyColor } from './recency'
import type { TaskStatus } from './taskStatus'

export type ViewMode = 'standard' | 'highlight' | 'task' | 'recency'

export type NodeAccent = ColorKey | `task-${TaskStatus}`

export interface BorderColorInput {
  color: ColorKey
  task: TaskField
  updatedAt: string
}

/**
 * In task view mode, a task's border shows its status color instead of its
 * own accent color (louder than the glyph alone); a non-task's border goes
 * quiet (the same neutral the default color uses). In recency mode, every
 * border derives from `updatedAt` regardless of task status. Otherwise,
 * the node's own selected accent color — highlight mode included, since it
 * only dims, never recolors (spec §6.2).
 */
export function resolveNodeAccent(
  node: BorderColorInput,
  viewMode: ViewMode,
  now: Date,
): NodeAccent {
  if (viewMode === 'task') {
    return isTask(node) ? `task-${node.task}` : 'gray'
  }
  if (viewMode === 'recency') return resolveRecencyColor(node.updatedAt, now)
  return node.color
}

export interface DimInput {
  color: ColorKey
  task: TaskField
}

/**
 * Whether the view mode itself dims a node (spec §6.2), on top of the
 * always-on `done` dimming. Task mode dims every non-task, so tasks stand
 * out. Highlight mode dims every node without a user-applied (non-gray)
 * color, so highlighted nodes stand out.
 */
export function isDimmedByViewMode(
  node: DimInput,
  viewMode: ViewMode,
): boolean {
  if (viewMode === 'task') return !isTask(node)
  if (viewMode === 'highlight') return node.color === 'gray'
  return false
}
