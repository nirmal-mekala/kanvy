import { describe, expect, it } from 'vitest'
import { isDimmedByViewMode, resolveNodeAccent } from './borderColor'

const now = new Date('2026-09-30T12:00:00.000Z')
const node = {
  color: 'violet' as const,
  task: 'none' as const,
  updatedAt: '2026-09-30T11:00:00.000Z',
}

describe('resolveNodeAccent', () => {
  it("uses the node's own color in standard mode", () => {
    expect(resolveNodeAccent(node, 'standard', now)).toBe('violet')
  })

  it("uses a task's status in task mode", () => {
    expect(resolveNodeAccent({ ...node, task: 'blocked' }, 'task', now)).toBe(
      'task-blocked',
    )
  })

  it("goes neutral gray for a non-task (task 'none') in task mode", () => {
    expect(resolveNodeAccent(node, 'task', now)).toBe('gray')
  })

  it('derives from updatedAt in recency mode, ignoring task status', () => {
    expect(
      resolveNodeAccent(
        {
          ...node,
          task: 'done',
          updatedAt: '2024-01-01T00:00:00Z',
        },
        'recency',
        now,
      ),
    ).toBe('coral')
  })

  it("keeps the node's own color in highlight mode", () => {
    expect(resolveNodeAccent(node, 'highlight', now)).toBe('violet')
  })
})

describe('isDimmedByViewMode', () => {
  const gray = { ...node, color: 'gray' as const }

  it('dims an uncolored (gray) node in highlight mode', () => {
    expect(isDimmedByViewMode(gray, 'highlight')).toBe(true)
  })

  it('does not dim a colored node in highlight mode, task or not', () => {
    expect(isDimmedByViewMode(node, 'highlight')).toBe(false)
    expect(isDimmedByViewMode({ ...node, task: 'todo' }, 'highlight')).toBe(
      false,
    )
  })

  it('dims a non-task in task mode, whatever its color', () => {
    expect(isDimmedByViewMode(node, 'task')).toBe(true)
    expect(isDimmedByViewMode({ ...node, task: 'todo' }, 'task')).toBe(false)
  })

  it('never dims in standard or recency mode', () => {
    expect(isDimmedByViewMode(gray, 'standard')).toBe(false)
    expect(isDimmedByViewMode(gray, 'recency')).toBe(false)
  })
})
