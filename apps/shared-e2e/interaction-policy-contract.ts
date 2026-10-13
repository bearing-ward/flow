import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

import type { Options } from './connection-threshold-harness.ts'

const entry = '/e2e/connection-threshold-harness.ts'

const read = (page: Page) =>
  page.evaluate(async (path) => {
    const harness = await import(path)

    return harness.read()
  }, entry)

const mount = async (page: Page, host: string, options: Options) => {
  await page.goto('/connection-threshold.html')
  await page.evaluate(
    async ({ path, host: adapter, options: settings }) => {
      const harness = await import(path)

      return harness.mount(adapter, settings)
    },
    { path: entry, host, options }
  )
  await expect(
    page.locator('[data-node-id="source"] [data-handle-id="out"]')
  ).toBeVisible()
}

const handle = (id: string) =>
  `[data-node-id="${id}"] [data-handle-id="${id === 'source' ? 'out' : 'in'}"]`

const center = async (page: Page, selector: string) => {
  const box = await page.locator(selector).boundingBox()

  if (box === null) {
    throw new Error(`Missing ${selector}`)
  }

  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}

export const interactionPolicyTests = (host: 'vanilla' | 'vue' | 'foldkit') => {
  for (const threshold of [0, 8]) {
    test(`selectNodesOnDrag ${host} activation ${threshold} preserves edges and pending silence`, async ({
      page,
    }) => {
      await mount(page, host, {
        nodeThreshold: threshold,
        selectNodesOnDrag: true,
        edge: true,
      })

      const point = await center(
        page,
        '[data-testid="flow-node"][data-node-id="source"]'
      )

      await page.mouse.move(point.x, point.y)
      await page.mouse.down()

      if (threshold > 0) {
        await page.mouse.move(point.x + threshold, point.y)
        const pending = await read(page)
        expect(pending.changes).toEqual([])
        expect(pending.events).not.toContain('nodeStart')
        await page.mouse.move(point.x + threshold + 1, point.y)
      }

      await expect
        .poll(async () => {
          const result = await read(page)

          return result.changes.filter(
            (change: { kind: string }) => change.kind === 'selection-set'
          )
        })
        .toHaveLength(1)
      const active = await read(page)
      expect(
        active.changes.find(
          (change: { kind: string }) => change.kind === 'selection-set'
        )
      ).toMatchObject({ nodeIds: ['source'], edgeIds: ['edge'] })
      expect(active.captureAtStart).toEqual([true])
      await page.mouse.up()
    })
  }

  for (const selected of [true, false]) {
    test(`selectNodesOnDrag ${host} controlled proposal selected=${selected}`, async ({
      page,
    }) => {
      await mount(page, host, {
        nodeThreshold: 0,
        selectNodesOnDrag: true,
        edge: true,
        sourceSelected: selected,
        controlled: true,
      })

      const point = await center(
        page,
        '[data-testid="flow-node"][data-node-id="source"]'
      )

      await page.mouse.move(point.x, point.y)
      await page.mouse.down()
      await expect
        .poll(async () => {
          const result = await read(page)

          return result.changes.filter(
            (change: { kind: string }) => change.kind === 'selection-set'
          )
        })
        .toHaveLength(1)
      const result = await read(page)
      expect(
        result.state.document.nodes.find(
          (node: { id: string }) => node.id === 'source'
        )?.selected
      ).toBe(selected)
      await page.mouse.up()
    })
  }

  test(`selectNodesOnDrag ${host} nonselectable drag remains admitted`, async ({
    page,
  }) => {
    await mount(page, host, {
      nodeThreshold: 0,
      selectNodesOnDrag: true,
      sourceSelectable: false,
    })

    const point = await center(
      page,
      '[data-testid="flow-node"][data-node-id="source"]'
    )

    await page.mouse.move(point.x, point.y)
    await page.mouse.down()
    await page.mouse.move(point.x + 20, point.y)
    await page.mouse.up()
    const result = await read(page)
    expect(result.events).toContain('nodeStart')
    expect(
      result.changes.filter(
        (change: { kind: string }) => change.kind === 'selection-set'
      )
    ).toEqual([])
  })

  test(`nodesConnectable ${host} completion reads replaced source`, async ({
    page,
  }) => {
    await mount(page, host, { click: true })
    await page.locator(handle('source')).click()
    await page.evaluate(async (path) => {
      const harness = await import(path)

      return harness.policyDisable('source')
    }, entry)
    await expect
      .poll(async () => {
        const result = await read(page)

        return result.state.document.nodes.find(
          (node: { id: string }) => node.id === 'source'
        )?.connectable
      })
      .toBe(false)
    await page.locator(handle('target')).click()
    const result = await read(page)
    expect(result.state.document.edges).toHaveLength(0)
  })

  if (host !== 'foldkit') {
    test(`nodesConnectable ${host} validator reentry disables target`, async ({
      page,
    }) => {
      await mount(page, host, { click: true, validatorDisables: 'target' })
      await page.locator(handle('source')).click()
      await page.locator(handle('target')).click()
      const result = await read(page)
      expect(
        result.changes.filter(
          (change: { kind: string }) => change.kind === 'edge-add'
        )
      ).toHaveLength(0)
    })
  }

  for (const route of ['pointer', 'click', 'keyboard']) {
    for (const global of [undefined, true, false]) {
      for (const local of [undefined, true, false]) {
        for (const endpoint of ['source', 'target']) {
          test(`nodesConnectable ${host} ${route} global=${String(global)} ${endpoint}=${String(local)}`, async ({
            page,
          }) => {
            const enabled = local ?? global ?? true
            await mount(page, host, {
              nodesConnectable: global,
              sourceConnectable: endpoint === 'source' ? local : true,
              targetConnectable: endpoint === 'target' ? local : true,
              click: true,
              threshold: 0,
            })

            if (route === 'pointer') {
              const source = await center(page, handle('source'))
              const target = await center(page, handle('target'))
              await page.mouse.move(source.x, source.y)
              await page.mouse.down()
              await page.mouse.move(target.x, target.y, { steps: 3 })
              await page.mouse.up()
            } else if (route === 'click') {
              await page.locator(handle('source')).click()
              await page.locator(handle('target')).click()
            } else {
              await page.locator(handle('source')).focus()
              await page.keyboard.press('Enter')
              await page.locator(handle('target')).focus()
              await page.keyboard.press('Enter')
            }

            await expect
              .poll(async () => {
                const result = await read(page)

                return result.state?.document.edges.length
              })
              .toBe(enabled ? 1 : 0)
          })
        }
      }
    }
  }
}
