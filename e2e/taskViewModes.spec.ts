import { expect, test } from '@playwright/test'
import { CHILD_BOARD_ID, childBoardDocument, seedBoard } from './fixtures/board'

// Stage 8 (task layer & view modes) — spec §6. Written against
// components/selection-menu/SelectionMenu.tsx's actual DOM contract
// (`.task-swatch`/`.task-swatch--active`, `.selection-menu`), Card/
// Container's `card--dimmed`/`card--done`/`container-node--selected`
// classes, and the toolbar's view-mode menu
// (`.toolbar__view-menu-item`).
//
// Run and passing (all 5) via the playwright-remote-browser skill. This
// run caught a real bug: every card's `updatedAt` was silently refreshed
// on first render (defeating recency mode almost entirely) — fixed via
// `setNodeHeightAtom` in state/atoms/nodes.ts. See AGENTS.md and
// ctx/notes/260915-phase6-e2e-test-scenario-checklist.md.

function textCard(id: string, x: number, y: number) {
  return {
    id,
    nodeType: 'card',
    cardType: 'text',
    size: 'regular',
    x,
    y,
    w: 224,
    h: 90,
    color: 'gray',
    content: id,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  }
}

async function seed(page: import('@playwright/test').Page, board: unknown) {
  await seedBoard(page, board, 'kanvy.board')
}

test.describe('task toggle & status (spec §6.1)', () => {
  test('selection menu adds a task and toggling Task again is idempotent', async ({
    page,
  }) => {
    await seed(page, {
      version: 1,
      nodes: [textCard('a', 100, 100)],
      edges: [],
      images: {},
    })
    await page.goto('/')
    await page.locator('[data-node-id="a"]:not(.node-connector)').click()

    await page.locator('.task-swatch[title="Task"]').click()
    await expect(
      page.locator('[data-node-id="a"]:not(.node-connector) .task-status-icon'),
    ).toBeVisible()

    // Cycle status via the menu, then re-click "Task" — status must survive.
    await page.locator('.task-swatch[title="blocked"]').click()
    await page.locator('.task-swatch[title="Task"]').click()
    await expect(page.locator('.task-swatch[title="blocked"]')).toHaveClass(
      /task-swatch--active/,
    )
  })

  test('a full v6 document (task { status }, index, type/kind) migrates to v7 on load, and un-tasking persists "none" (schema v7)', async ({
    page,
  }) => {
    const now = '2026-01-01T00:00:00.000Z'
    await seed(page, {
      ...(childBoardDocument([]) as Record<string, unknown>),
      version: 6,
      nodes: [
        {
          id: 'a',
          boardId: CHILD_BOARD_ID,
          type: 'card',
          kind: 'text',
          size: 'regular',
          x: 100,
          y: 100,
          w: 224,
          h: 90,
          color: 'gray',
          task: { status: 'blocked' },
          status: 'active',
          index: 0,
          content: 'a',
          createdAt: now,
          updatedAt: now,
        },
      ],
      images: [],
    })
    await page.goto(`/${CHILD_BOARD_ID}`)
    const card = page.locator('[data-node-id="a"]:not(.node-connector)')
    await expect(
      card.locator('.task-status-icon[data-task-status="blocked"]'),
    ).toBeVisible()

    await card.click()
    await page.locator('.task-swatch[title="Default"]').click()
    await expect(card.locator('.task-status-icon')).toHaveCount(0)

    await expect
      .poll(async () => {
        const raw = await page.evaluate(() =>
          localStorage.getItem('kanvy.board'),
        )
        const stored = JSON.parse(raw ?? '{}')
        const node = stored.nodes?.find((n: { id: string }) => n.id === 'a')
        return { version: stored.version, node }
      })
      .toEqual({
        version: 7,
        node: expect.objectContaining({
          nodeType: 'card',
          cardType: 'text',
          position: 0,
          task: 'none',
        }),
      })
    const stored = JSON.parse(
      (await page.evaluate(() => localStorage.getItem('kanvy.board'))) ?? '{}',
    )
    const node = stored.nodes.find((n: { id: string }) => n.id === 'a')
    for (const oldKey of ['type', 'kind', 'index']) {
      expect(node).not.toHaveProperty(oldKey)
    }
  })

  test('done styling strikes through and dims the caption', async ({
    page,
  }) => {
    await seed(page, {
      version: 1,
      nodes: [
        {
          ...textCard('a', 100, 100),
          task: { status: 'done' },
        },
      ],
      edges: [],
      images: {},
    })
    await page.goto('/')
    await expect(
      page.locator('[data-node-id="a"]:not(.node-connector)'),
    ).toHaveClass(/card--done/)
  })
})

test.describe('view modes (spec §6.2)', () => {
  test('task view dims non-task nodes', async ({ page }) => {
    await seed(page, {
      version: 1,
      nodes: [
        textCard('plain', 100, 100),
        { ...textCard('task', 400, 100), task: { status: 'todo' } },
      ],
      edges: [],
      images: {},
    })
    await page.goto('/')
    await page.locator('button[title="Change view mode"]').click()
    await page.locator('.toolbar__view-menu-item', { hasText: 'Task' }).click()

    await expect(
      page.locator('[data-node-id="plain"]:not(.node-connector)'),
    ).toHaveClass(/card--dimmed/)
    await expect(
      page.locator('[data-node-id="task"]:not(.node-connector)'),
    ).not.toHaveClass(/card--dimmed/)
  })

  test('highlighted view dims uncolored nodes only, and is second in the menu (after Standard)', async ({
    page,
  }) => {
    await seed(page, {
      version: 1,
      nodes: [
        textCard('plain', 100, 100),
        { ...textCard('colored', 400, 100), color: 'violet' },
      ],
      edges: [],
      images: {},
    })
    await page.goto('/')
    await page.locator('button[title="Change view mode"]').click()
    await expect(page.locator('.toolbar__view-menu-item')).toHaveText([
      'Standard',
      'Highlighted',
      'Task',
      'Recency',
    ])
    await page
      .locator('.toolbar__view-menu-item', { hasText: 'Highlighted' })
      .click()

    await expect(
      page.locator('[data-node-id="plain"]:not(.node-connector)'),
    ).toHaveClass(/card--dimmed/)
    await expect(
      page.locator('[data-node-id="colored"]:not(.node-connector)'),
    ).not.toHaveClass(/card--dimmed/)
  })

  test('recency view colors borders by updatedAt age, ignoring task status', async ({
    page,
  }) => {
    const now = new Date()
    const old = new Date(now.getTime() - 60 * 24 * 60 * 60 * 1000) // 60 days
    await seed(page, {
      version: 1,
      nodes: [
        { ...textCard('fresh', 100, 100), updatedAt: now.toISOString() },
        { ...textCard('stale', 400, 100), updatedAt: old.toISOString() },
      ],
      edges: [],
      images: {},
    })
    await page.goto('/')
    await page.locator('button[title="Change view mode"]').click()
    await page
      .locator('.toolbar__view-menu-item', { hasText: 'Recency' })
      .click()

    const freshColor = await page
      .locator('[data-node-id="fresh"]:not(.node-connector)')
      .evaluate((el) => getComputedStyle(el).borderColor)
    const staleColor = await page
      .locator('[data-node-id="stale"]:not(.node-connector)')
      .evaluate((el) => getComputedStyle(el).borderColor)
    expect(freshColor).not.toBe(staleColor)
  })

  test("recency view re-evaluates periodically while active (Canvas.tsx's 60s interval)", async ({
    page,
  }) => {
    const ONE_MONTH_MS = 30 * 24 * 60 * 60 * 1000
    const install = new Date('2026-06-01T00:00:00.000Z')
    // Just inside the "lime" (<=1 month) threshold — 30s of headroom before
    // it crosses into "amber".
    const updatedAt = new Date(
      install.getTime() - (ONE_MONTH_MS - 30_000),
    ).toISOString()

    // Installed before navigation so the interval Canvas.tsx sets up on
    // mount is one this fake clock actually controls.
    await page.clock.install({ time: install })
    await seed(page, {
      version: 1,
      nodes: [{ ...textCard('a', 100, 100), updatedAt }],
      edges: [],
      images: {},
    })
    await page.goto('/')
    await page.locator('button[title="Change view mode"]').click()
    await page
      .locator('.toolbar__view-menu-item', { hasText: 'Recency' })
      .click()

    const card = page.locator('[data-node-id="a"]:not(.node-connector)')
    const before = await card.evaluate((el) => getComputedStyle(el).borderColor)

    // Past both the 60s re-evaluation interval and the lime→amber
    // boundary — nothing else touches this node, so a color change can
    // only come from the periodic re-evaluation actually firing.
    await page.clock.fastForward(65_000)

    const after = await card.evaluate((el) => getComputedStyle(el).borderColor)
    expect(after).not.toBe(before)
  })
})
