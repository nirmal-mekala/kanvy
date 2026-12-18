// Static container rendering (spec §4.5) — visual parity with the
// prototype's Group.jsx, minus drag/resize (Stage 5), task/color/pattern
// selection-menu wiring (Stage 8), and connector affordances (Stage 6).

import { useState } from 'react'
import {
  isDimmedByViewMode,
  resolveNodeAccent,
  type ViewMode,
} from '../../colors/borderColor'
import { resolveColorHex, type Theme } from '../../colors/colorKey'
import { patternBackgroundImage } from '../../colors/patterns'
import type { Side } from '../../geometry/anchor'
import { type ContainerNode, isTask } from '../../schema/node'
import { NodeConnectors } from '../canvas/NodeConnectors'
import { ResizeHandles } from '../canvas/ResizeHandles'
import type { ResizeDir, ResizeKind } from '../canvas/useBoardInteraction'
import { RecencyIndicator } from '../card/RecencyIndicator'
import { TaskStatusIcon } from '../card/TaskStatusIcon'

// CRAP scoring penalizes this component's 0% coverage — component tests
// aren't a required tier for v0 (spec §13); real coverage comes from
// e2e/visual-regression specs (Stages 4-10), which fallow's static
// analysis can't see.
// fallow-ignore-next-line complexity
export function Container({
  node,
  theme,
  viewMode,
  selected = false,
  dragging = false,
  connectorsVisible = false,
  connectorActiveSide = null,
  onDragHandlePointerDown,
  onDragHandlePointerMove,
  onDragHandlePointerUp,
  onDragHandlePointerCancel,
  onResizePointerDown,
  onResizePointerMove,
  onResizePointerUp,
  onResizePointerCancel,
  onConnectorPointerDown,
  onConnectorPointerMove,
  onConnectorPointerUp,
}: {
  node: ContainerNode
  theme: Theme
  viewMode: ViewMode
  selected?: boolean
  /** A transient z-index bump for the whole gesture (spec §4.4/container.css's `.container-node--dragging`) — never a change to stored node order. */
  dragging?: boolean
  connectorsVisible?: boolean
  connectorActiveSide?: Side | null
  onDragHandlePointerDown?: (id: string, e: React.PointerEvent) => void
  onDragHandlePointerMove?: (e: React.PointerEvent) => void
  onDragHandlePointerUp?: (e: React.PointerEvent) => void
  onDragHandlePointerCancel?: (e: React.PointerEvent) => void
  onResizePointerDown?: (
    id: string,
    dir: ResizeDir,
    kind: ResizeKind,
    e: React.PointerEvent,
  ) => void
  onResizePointerMove?: (e: React.PointerEvent) => void
  onResizePointerUp?: (e: React.PointerEvent) => void
  onResizePointerCancel?: (e: React.PointerEvent) => void
  onConnectorPointerDown?: (
    id: string,
    side: Side,
    e: React.PointerEvent,
  ) => void
  onConnectorPointerMove?: (e: React.PointerEvent) => void
  onConnectorPointerUp?: (e: React.PointerEvent) => void
}) {
  const [hovered, setHovered] = useState(false)
  const accent = resolveNodeAccent(node, viewMode, new Date())
  // The pattern tint matches the container's own selected color (spec §3)
  // — the same flat hex the border would use outside task/recency view
  // modes. Task view mode strips container backgrounds entirely (spec
  // §6.2) so the border's status color isn't competing with a pattern.
  // Highlight view mode dims an uncolored container the same way: its
  // pattern is suppressed (spec §6.2).
  const patternImage =
    viewMode === 'task' || isDimmedByViewMode(node, viewMode)
      ? undefined
      : patternBackgroundImage(node.pattern, resolveColorHex(node.color, theme))

  const classNames = [
    'container-node',
    selected && 'container-node--selected',
    dragging && 'container-node--dragging',
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <div
      data-node-id={node.id}
      data-testid="container"
      data-accent={accent}
      className={classNames}
      style={{
        left: node.x,
        top: node.y,
        width: node.w,
        height: node.h,
        backgroundImage: patternImage,
      }}
      onPointerEnter={() => setHovered(true)}
      onPointerLeave={() => setHovered(false)}
    >
      <div
        className="container-node__drag-handle"
        onPointerDown={
          onDragHandlePointerDown &&
          ((e) => onDragHandlePointerDown(node.id, e))
        }
        onPointerMove={onDragHandlePointerMove}
        onPointerUp={onDragHandlePointerUp}
        onPointerCancel={onDragHandlePointerCancel}
      >
        {viewMode === 'recency' && (
          <RecencyIndicator
            updatedAt={node.updatedAt}
            now={new Date()}
            className="recency-indicator"
          />
        )}
        {isTask(node) && (
          <TaskStatusIcon
            status={node.task}
            className="task-status-icon"
            ariaLabel={`Status: ${node.task.replace('_', ' ')}`}
          />
        )}
      </div>
      {onResizePointerDown && onResizePointerMove && onResizePointerUp && (
        <ResizeHandles
          id={node.id}
          kind="container"
          onPointerDown={onResizePointerDown}
          onPointerMove={onResizePointerMove}
          onPointerUp={onResizePointerUp}
          {...(onResizePointerCancel
            ? { onPointerCancel: onResizePointerCancel }
            : {})}
        />
      )}
      {(hovered || selected || connectorsVisible) &&
        onConnectorPointerDown &&
        onConnectorPointerMove &&
        onConnectorPointerUp && (
          <NodeConnectors
            nodeId={node.id}
            activeSide={connectorActiveSide}
            onPointerDown={onConnectorPointerDown}
            onPointerMove={onConnectorPointerMove}
            onPointerUp={onConnectorPointerUp}
          />
        )}
    </div>
  )
}
