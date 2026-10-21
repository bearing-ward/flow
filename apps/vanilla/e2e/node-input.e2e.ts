import { expect, test } from '@playwright/test'

import { selectionBoundsContract } from '../../shared-e2e/node-input-contract.ts'

test.use({ viewport: { width: 1280, height: 720 } })

test('threshold-zero label press and release selects without moving the node', async ({
  page,
}) => {
  await page.goto('/upstream/nodes/general')
  const node = page.locator('.flow-node[data-node-id="Node-1"]')
  const label = node.locator('.flow-node-content')
  await expect(label).toBeVisible()
  const before = await node.boundingBox()
  await label.hover()
  await page.mouse.down()
  await expect(node).toHaveClass(/dragging/u)
  await page.mouse.up()
  await expect(node).toHaveClass(/selected/u)
  await expect(node).not.toHaveClass(/dragging/u)
  await expect(node).toBeFocused()
  expect(await node.boundingBox()).toEqual(before)
})

selectionBoundsContract('vanilla')
