import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import { Match } from 'effect'

import type { MouseButton } from '../../packages/core/dist/public.js'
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

const vueAdmissionPolicyTests = () => {
  for (const enabled of [false, true]) {
    test(`nodesConnectable vue native pending admission override=${String(enabled)}`, async ({
      page,
    }) => {
      await mount(page, 'vue', {
        nodesConnectable: !enabled,
        sourceConnectable: enabled,
        targetConnectable: true,
        threshold: 10,
        click: false,
      })
      const source = await center(page, handle('source'))
      const target = await center(page, handle('target'))
      await page.mouse.move(source.x, source.y)
      await page.mouse.down()
      const pending = await read(page)
      expect(pending.captured).toBe(enabled)
      expect(pending.events).toEqual([])
      expect(pending.preview).toBeNull()
      await page.mouse.move(source.x + 1, source.y)
      await page.mouse.up()
      const released = await read(page)
      expect(released.captured).toBe(false)
      expect(released.captureEvents).toEqual(enabled ? ['got', 'lost'] : [])
      expect(released.events).toEqual([])
      expect(released.nodeClicks).toContain('source')
      await page.mouse.move(source.x, source.y)
      await page.mouse.down()
      await page.mouse.move(target.x, target.y, { steps: 3 })
      await page.mouse.up()
      await expect
        .poll(async () => {
          const result = await read(page)

          return result.state.document.edges.length
        })
        .toBe(enabled ? 1 : 0)
      const completed = await read(page)
      expect(completed.captured).toBe(false)

      if (enabled) {
        expect(completed.events).toContain('connectStart')
        expect(completed.events).toContain('connectEnd')
      } else {
        expect(completed.captureEvents).toEqual([])
        expect(completed.events).toEqual([])
      }
    })
  }

  for (const inPlace of [false, true]) {
    test(`panOnDrag vue mixed invalid current policy blocks native input inPlace=${String(inPlace)}`, async ({
      page,
    }) => {
      await mount(page, 'vue', { pan: [1] })
      await page.evaluate(
        async ({ path, mutate }) => {
          const harness = await import(path)
          harness.panPolicy([1.5, 2], mutate)
        },
        { path: entry, mutate: inPlace }
      )
      await expect
        .poll(async () => {
          const result = await read(page)

          return result.errors.length
        })
        .toBeGreaterThan(0)
      await page.locator('vite-error-overlay').evaluateAll((overlays) => {
        for (const overlay of overlays) {
          overlay.remove()
        }
      })
      const before = await read(page)
      await page.mouse.move(800, 500)
      await page.mouse.down({ button: 'right' })
      const pressed = await read(page)

      const captured = await page
        .getByTestId('flow-canvas')
        .evaluate(
          (canvas, pointerId) => canvas.hasPointerCapture(pointerId),
          pressed.pointerId
        )

      expect(captured).toBe(false)
      await page.mouse.move(830, 520)
      await page.mouse.up({ button: 'right' })
      const invalid = await read(page)
      expect(invalid.viewportEvents).toEqual([])
      expect(invalid.viewportProposals).toEqual([])
      expect(invalid.captureEvents).toEqual([])
      expect(invalid.state.viewport).toEqual(before.state.viewport)
      expect(invalid.renderedTransform).toBe(before.renderedTransform)
      expect(invalid.events).toContain('paneContext')
      await page.evaluate(
        async ({ path, mutate }) => {
          const harness = await import(path)
          harness.clearEvents()
          harness.panPolicy([2], mutate)
        },
        { path: entry, mutate: inPlace }
      )
      await page.mouse.move(800, 500)
      await page.mouse.down({ button: 'right' })
      await page.mouse.move(830, 520)
      await page.mouse.up({ button: 'right' })
      await expect
        .poll(async () => {
          const result = await read(page)

          return result.state.viewport
        })
        .toEqual({
          ...before.state.viewport,
          x: before.state.viewport.x + 30,
          y: before.state.viewport.y + 20,
        })
      const recovered = await read(page)
      expect(recovered.viewportEvents[0]).toBe('start')
      expect(recovered.viewportEvents).toContain('change')
      expect(recovered.viewportEvents.at(-1)).toBe('end')
      expect(recovered.captureEvents).toContain('got')
      expect(recovered.events).not.toContain('paneContext')
      expect(recovered.renderedTransform).not.toBe(before.renderedTransform)
    })
  }
}

export const interactionPolicyTests = (host: 'vanilla' | 'vue' | 'foldkit') => {
  test(`public interaction policy example ${host}`, async ({ page }) => {
    await page.goto('/interaction-policy.html')

    const node = page
      .getByTestId('flow-node')
      .filter({ has: page.locator('[data-handle-id="out"]') })
      .first()

    await expect(node).toBeVisible()

    if (host === 'foldkit') {
      const canvas = await page.getByTestId('flow-canvas').boundingBox()
      const header = await page.locator('header').boundingBox()
      const content = await node.boundingBox()

      if (canvas === null || header === null || content === null) {
        throw new Error('Missing public example geometry')
      }

      expect(canvas.height).toBeGreaterThan(0)
      expect(canvas.y).toBeGreaterThanOrEqual(header.y + header.height)
      expect(content.y).toBeGreaterThanOrEqual(header.y + header.height)
    }

    await page.locator(handle('source')).click()
    await page.locator(handle('target')).click()

    if (host === 'foldkit') {
      const edge = page.locator(
        '[data-testid="flow-edge"][data-source-id="source"][data-source-handle="out"][data-target-id="target"][data-target-handle="in"]'
      )

      await expect(edge).toHaveCount(1)
      await expect(
        edge.getByRole('button', { name: 'Edge edge-1' })
      ).toHaveCount(1)
    } else {
      await expect(
        page.getByRole('button', { name: 'Edge from Source to Target' })
      ).toHaveCount(1)
    }

    const point = await center(
      page,
      '[data-testid="flow-node"][data-node-id="source"]'
    )

    await page.mouse.move(point.x, point.y)
    await page.mouse.down()
    await page.mouse.move(point.x + 20, point.y)
    await page.mouse.up()

    await (host === 'vanilla'
      ? expect(
          page.locator('[data-testid="flow-node"][data-node-id="source"]')
        ).toHaveClass(/selected/u)
      : expect(
          page.locator(
            '[data-node-id="source"] [aria-label^="Resize Source from"]'
          )
        ).toHaveCount(8))

    const viewport = page.locator(
      '.flow-viewport, .flow-vue-viewport, .flow-foldkit-viewport'
    )

    const before = await viewport.getAttribute('style')
    await page.mouse.move(800, 500)
    await page.mouse.down({ button: 'middle' })
    await page.mouse.move(830, 520)
    await page.mouse.up({ button: 'middle' })
    await expect(viewport).not.toHaveAttribute('style', before ?? '')
  })

  for (const value of [null, [-1], [5], [1.5], ['2']]) {
    test(`panOnDrag ${host} rejects initial ${JSON.stringify(value)}`, async ({
      page,
    }) => {
      await page.goto('/connection-threshold.html')

      const rejected = await page.evaluate(
        async ({ path, value: candidate, adapter }) => {
          const harness = await import(path)

          return harness.invalidPan(adapter, candidate)
        },
        { path: entry, value, adapter: host }
      )

      expect(rejected).toBe(true)
    })
  }

  if (host === 'vue') {
    vueAdmissionPolicyTests()
    test('panOnDrag vue synchronous replacement decodes current arrays', async ({
      page,
    }) => {
      await mount(page, host, { pan: [1] })
      await page.evaluate(async (path) => {
        const harness = await import(path)
        harness.panPolicy([5])
      }, entry)
      await expect
        .poll(async () => {
          const result = await read(page)

          return result.errors.length
        })
        .toBeGreaterThan(0)
      await page.evaluate(async (path) => {
        const harness = await import(path)
        harness.panPolicy([2])
      }, entry)
      const before = await read(page)
      await page.mouse.move(800, 500)
      await page.mouse.down({ button: 'right' })
      await page.mouse.move(830, 500)
      await page.mouse.up({ button: 'right' })
      await expect
        .poll(async () => {
          const result = await read(page)

          return result.state.viewport.x
        })
        .toBe(before.state.viewport.x + 30)
    })
  }

  test(`panOnDrag ${host} middle pane changes rendered viewport after release`, async ({
    page,
  }) => {
    await mount(page, host, { pan: [1, 2] })
    const before = await read(page)
    await page.mouse.move(800, 500)
    await page.mouse.down({ button: 'middle' })
    await page.mouse.move(840, 530)
    await page.mouse.up({ button: 'middle' })
    await expect
      .poll(async () => {
        const result = await read(page)

        return result.state.viewport
      })
      .toEqual({
        ...before.state.viewport,
        x: before.state.viewport.x + 40,
        y: before.state.viewport.y + 30,
      })
    const after = await read(page)
    expect(after.renderedTransform).not.toBe(before.renderedTransform)
    expect(after.captured).toBe(false)
  })

  const buttons: readonly {
    readonly button: 'left' | 'middle' | 'right'
    readonly nativeButton: MouseButton
  }[] = [
    { button: 'left', nativeButton: 0 },
    { button: 'middle', nativeButton: 1 },
    { button: 'right', nativeButton: 2 },
  ]

  for (const { button, nativeButton } of buttons) {
    test(`panOnDrag ${host} native ${button} allowed and empty policy`, async ({
      page,
    }) => {
      await mount(page, host, {
        pan: [nativeButton, nativeButton],
        selectionOnDrag: false,
      })
      const before = await read(page)
      const input = { button }
      await page.mouse.move(800, 500)
      await page.mouse.down(input)
      await page.mouse.move(840, 530)
      await page.mouse.up(input)
      await expect
        .poll(async () => {
          const result = await read(page)

          return result.state.viewport.x
        })
        .toBe(before.state.viewport.x + 40)

      const prevented = await page.evaluate(() => {
        const canvas = document.querySelector('[data-testid="flow-canvas"]')

        const event = new MouseEvent('contextmenu', {
          bubbles: true,
          cancelable: true,
          button: 2,
        })

        canvas?.dispatchEvent(event)

        return event.defaultPrevented
      })

      expect(prevented).toBe(host === 'foldkit' || button === 'right')

      if (button === 'right') {
        const result = await read(page)
        expect(result.events).not.toContain('paneContext')
      }

      await mount(page, host, { pan: [], selectionOnDrag: true })
      const disabled = await read(page)
      await page.mouse.move(800, 500)
      await page.mouse.down(input)
      await page.mouse.move(840, 530)

      if (button !== 'left') {
        await expect(page.getByTestId('flow-selection-rect')).toHaveCount(0)
      }

      await page.mouse.up(input)
      const result = await read(page)
      expect(result.state.viewport).toEqual(disabled.state.viewport)
    })
  }

  test(`panOnDrag ${host} exclusions and nonprimary node preserve context callbacks`, async ({
    page,
  }) => {
    await mount(page, host, { pan: [2], selectionOnDrag: true, edge: true })
    const initial = await read(page)

    const point = await center(
      page,
      '[data-testid="flow-node"][data-node-id="source"]'
    )

    await page.mouse.move(point.x, point.y)
    await page.mouse.down({ button: 'right' })
    await page.mouse.move(point.x + 20, point.y)
    await page.mouse.up({ button: 'right' })
    const node = await read(page)
    expect(node.state.viewport).toEqual(initial.state.viewport)
    expect(node.events).not.toContain('nodeStart')

    if (host === 'foldkit') {
      expect(node.rawEvents).toContainEqual(
        expect.objectContaining({
          name: 'onSelectionContextMenu',
          nodeId: 'source',
          edgeId: null,
        })
      )
    } else {
      expect(node.events).toContain('nodeContext')
    }

    await page
      .getByTestId('flow-canvas')
      .evaluate((canvas) =>
        canvas.classList.add('nopan', 'flow-vue-no-pan', 'flow-foldkit-nopan')
      )

    await page.mouse.move(800, 500)
    await page.mouse.down({ button: 'right' })
    await page.mouse.move(830, 510)
    await page.mouse.up({ button: 'right' })

    const excluded = await read(page)
    expect(excluded.state.viewport).toEqual(initial.state.viewport)
    await expect(page.getByTestId('flow-selection-rect')).toHaveCount(0)
  })

  if (host === 'vanilla') {
    test('selectNodesOnDrag vanilla false keeps pane rectangles available', async ({
      page,
    }) => {
      await mount(page, host, { selectNodesOnDrag: false, pan: false })
      await page.keyboard.down('Shift')
      await page.mouse.move(800, 500)
      await page.mouse.down()
      await page.mouse.move(830, 510)
      await expect(page.getByTestId('flow-selection-rect')).toBeVisible()
      await page.mouse.up()
      await page.keyboard.up('Shift')
    })
  }

  if (host === 'vue') {
    test('nodesConnectable vue connect callback replacement rejects completion', async ({
      page,
    }) => {
      await mount(page, host, { click: true, connectDisables: 'target' })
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
      expect(
        active.events.indexOf('selection') < active.events.indexOf('nodeStart')
      ).toBe(host === 'foldkit')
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
      await page.evaluate(async (path) => {
        const harness = await import(path)
        harness.adoptSelection()
      }, entry)
      await expect
        .poll(async () => {
          const adopted = await read(page)

          return adopted.state.document.nodes.find(
            (node: { id: string }) => node.id === 'source'
          )?.selected
        })
        .toBe(true)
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

  test(`nodesConnectable ${host} skips disabled direct and nearer radius candidate`, async ({
    page,
  }) => {
    await mount(page, host, { radiusCandidate: true, threshold: 0 })
    const from = await center(page, handle('source'))
    const to = await center(page, handle('original'))
    await page.mouse.move(from.x, from.y)
    await page.mouse.down()
    await page.mouse.move(to.x, to.y)
    await expect
      .poll(async () => {
        const result = await read(page)

        return result.preview?.candidate?.target
      })
      .toBe('target')
    await page.mouse.up()
    await expect
      .poll(async () => {
        const result = await read(page)

        return result.state.document.edges[0]?.target
      })
      .toBe('target')
  })

  for (const replacement of [true, false]) {
    test(`nodesConnectable ${host} inherited reconnect anchor replacement=${replacement}`, async ({
      page,
    }) => {
      await mount(page, host, {
        nodesConnectable: false,
        targetConnectable: replacement,
        edge: true,
        threshold: 0,
      })

      const anchor = Match.value(host).pipe(
        Match.when(
          'foldkit',
          () => '[data-edge-id="edge"][data-edge-endpoint="target"]'
        ),
        Match.when(
          'vue',
          () => '[data-edge-id="edge"][data-endpoint="target"]'
        ),
        Match.orElse(() => '[data-edge-id="edge"] [data-endpoint="target"]')
      )

      const from = await center(page, anchor)
      const to = await center(page, handle('target'))
      await page.mouse.move(from.x, from.y)
      await page.mouse.down()
      await page.mouse.move(to.x, to.y)
      await page.mouse.up()
      const result = await read(page)
      expect(result.events).toContain('reconnectStart')
      expect(result.state.document.edges[0]?.target).toBe(
        replacement ? 'target' : 'original'
      )
    })
  }

  if (host === 'foldkit') {
    test('nodesConnectable foldkit independent empty target allow list', async ({
      page,
    }) => {
      await mount(page, host, { allowedTargets: [], click: true })
      await page.locator(handle('source')).click()
      await page.locator(handle('target')).click()
      const result = await read(page)
      expect(result.state.document.edges).toHaveLength(0)
    })
  }

  test(`selectNodesOnDrag ${host} start callback replacement respects host publication order`, async ({
    page,
  }) => {
    await mount(page, host, {
      nodeThreshold: 0,
      selectNodesOnDrag: true,
      reentrant: 'replace',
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

        return result.state.document.nodes.length
      })
      .toBe(0)
    const result = await read(page)
    expect(
      result.changes.filter(
        (change: { kind: string }) => change.kind === 'selection-set'
      )
    ).toHaveLength(host === 'foldkit' ? 1 : 0)
    await page.mouse.up()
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

  for (const pan of [undefined, false]) {
    test(`panOnDrag ${host} native default and false policy=${String(pan)}`, async ({
      page,
    }) => {
      await mount(page, host, {
        pan,
        selectionOnDrag: false,
      })
      const before = await read(page)
      await page.mouse.move(800, 500)
      await page.mouse.down()
      await page.mouse.move(830, 510)
      await page.mouse.up()
      const after = await read(page)
      expect(after.state.viewport.x).toBe(
        before.state.viewport.x +
          (pan === undefined && host !== 'foldkit' ? 30 : 0)
      )
    })
  }

  test(`panOnDrag ${host} controlled viewport proposal refusal and adoption`, async ({
    page,
  }) => {
    await mount(page, host, { pan: [1], viewportControlled: true })
    const before = await read(page)
    await page.mouse.move(800, 500)
    await page.mouse.down({ button: 'middle' })
    await page.mouse.move(830, 520)
    await page.mouse.up({ button: 'middle' })
    await expect
      .poll(async () => {
        const observed1 = await read(page)

        return observed1.viewportProposals.at(-1)
      })
      .toEqual({ x: 110, y: 100, zoom: 1 })
    const refused = await read(page)
    expect(refused.state.viewport).toEqual(before.state.viewport)
    await page.evaluate(async (path) => {
      const harness2 = await import(path)

      return harness2.adoptViewport()
    }, entry)
    await expect
      .poll(async () => {
        const observed3 = await read(page)

        return observed3.state.viewport
      })
      .toEqual({ x: 110, y: 100, zoom: 1 })
    await expect
      .poll(async () => {
        const observed4 = await read(page)

        return observed4.renderedTransform
      })
      .not.toBe(before.renderedTransform)
  })

  if (host !== 'foldkit') {
    test(`panOnDrag ${host} activation key gates native pan and post-release context`, async ({
      page,
    }) => {
      await mount(page, host, { pan: [2], panKey: true })
      await page.mouse.move(800, 500)
      await page.mouse.down({ button: 'right' })
      await page.mouse.move(830, 510)
      await page.mouse.up({ button: 'right' })
      const observed5 = await read(page)
      expect(observed5.state.viewport).toEqual({
        x: 80,
        y: 80,
        zoom: 1,
      })
      const observed6 = await read(page)
      expect(observed6.events).toContain('paneContext')
      await page.evaluate(async (path) => {
        const harness7 = await import(path)

        return harness7.clearEvents()
      }, entry)
      await page.keyboard.down('Alt')
      await page.mouse.down({ button: 'right' })
      await page.mouse.move(860, 520)
      await page.mouse.up({ button: 'right' })
      await expect
        .poll(async () => {
          const observed8 = await read(page)

          return observed8.state.viewport.x
        })
        .toBe(110)
      const observed9 = await read(page)
      expect(observed9.events).not.toContain('paneContext')
      await page.keyboard.up('Alt')
      await page.mouse.click(860, 520, { button: 'right' })
      const observed10 = await read(page)
      expect(observed10.events).toContain('paneContext')
    })

    test(`nodesConnectable ${host} validator handle replacement rejects completion`, async ({
      page,
    }) => {
      await mount(page, host, { click: true, validatorRemovesHandle: true })
      await page.locator(handle('source')).focus()
      await page.keyboard.press('Enter')
      await page.locator(handle('target')).focus()
      await page.keyboard.press('Enter')
      const observed11 = await read(page)
      expect(
        observed11.changes.filter(
          (change: { kind: string }) => change.kind === 'edge-add'
        )
      ).toEqual([])
    })
  }

  if (host === 'vanilla') {
    test('panOnDrag vanilla separate Effect constructors reject explicit null', async ({
      page,
    }) => {
      await page.goto('/connection-threshold.html')

      const result = await page.evaluate(async (path) => {
        const harness = await import(path)

        return harness.invalidPanHost(null)
      }, entry)

      expect(result).toEqual([true, true])
    })

    test('panOnDrag vanilla separate Effect constructors decode arrays', async ({
      page,
    }) => {
      await page.goto('/connection-threshold.html')

      const result = await page.evaluate(async (path) => {
        const harness12 = await import(path)

        return harness12.invalidPanHost([5])
      }, entry)

      expect(result).toEqual([true, true])
    })
  }

  test(`panOnDrag ${host} native nonprimary handles anchors resize and edge context`, async ({
    page,
  }) => {
    await mount(page, host, { pan: [1, 2], edge: true, sourceSelected: true })
    const before = await read(page)

    const anchor = Match.value(host).pipe(
      Match.when(
        'foldkit',
        () => '[data-edge-id="edge"][data-edge-endpoint="target"]'
      ),
      Match.when('vue', () => '[data-edge-id="edge"][data-endpoint="target"]'),
      Match.orElse(() => '[data-edge-id="edge"] [data-endpoint="target"]')
    )

    const resize =
      host === 'vanilla'
        ? '[data-node-id="source"] .flow-node-resize-handle[data-direction]'
        : '[data-node-id="source"] [aria-label^="Resize Source from"]'

    const dragControl = async (selector: string) => {
      const box = await page.locator(selector).first().boundingBox()

      if (box === null) {
        throw new Error(`Missing ${selector}`)
      }

      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
      await page.mouse.down({ button: 'middle' })
      await page.mouse.move(box.x + 30, box.y + 20)
      await page.mouse.up({ button: 'middle' })
    }

    await dragControl(handle('source'))
    await dragControl(anchor)
    await dragControl(resize)

    const after = await read(page)
    expect(after.state.document.edges).toEqual(before.state.document.edges)
    expect(
      after.state.document.nodes.map(
        (node: { position: { x: number; y: number } }) => node.position
      )
    ).toEqual(
      before.state.document.nodes.map(
        (node: { position: { x: number; y: number } }) => node.position
      )
    )
    expect(after.changes).toEqual([])
    expect(after.state.viewport).toEqual(before.state.viewport)
    expect(after.events).not.toContain('connectStart')
    expect(after.events).not.toContain('reconnectStart')
    await page
      .getByRole('button', {
        name:
          host === 'foldkit' ? 'Keep label' : 'Edge from Source to Original',
        exact: true,
      })
      .click({ button: 'right', force: true })
    await expect
      .poll(async () => {
        const result = await read(page)

        return host === 'foldkit'
          ? result.rawEvents.some(
              (event: { name: string; edgeId?: string }) =>
                event.name === 'onSelectionContextMenu' &&
                event.edgeId === 'edge'
            )
          : result.events.includes('edgeContext')
      })
      .toBe(true)
  })

  for (const policy of [undefined, false]) {
    test(`selectNodesOnDrag ${host} default and false policy=${String(policy)}`, async ({
      page,
    }) => {
      await mount(page, host, { selectNodesOnDrag: policy, nodeThreshold: 0 })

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
      ).toHaveLength(policy === undefined && host === 'vanilla' ? 1 : 0)
    })
  }

  test(`selectNodesOnDrag ${host} failed capture stays silent at zero`, async ({
    page,
  }) => {
    await mount(page, host, { selectNodesOnDrag: true, nodeThreshold: 0 })
    await page.evaluate(async (path) => {
      const harness13 = await import(path)

      return harness13.captureFailure(true)
    }, entry)

    const point = await center(
      page,
      '[data-testid="flow-node"][data-node-id="source"]'
    )

    await page.mouse.move(point.x, point.y)
    await page.mouse.down()
    const result = await read(page)
    expect(result.events).not.toContain('nodeStart')
    expect(result.changes).toEqual([])
    await page.mouse.up()
    await page.evaluate(async (path) => {
      const harness14 = await import(path)

      return harness14.captureFailure(false)
    }, entry)
  })

  test(`selectNodesOnDrag ${host} current membership preserves admitted single-node drag`, async ({
    page,
  }) => {
    await mount(page, host, {
      selectNodesOnDrag: true,
      nodeThreshold: 8,
      edge: true,
    })

    const point = await center(
      page,
      '[data-testid="flow-node"][data-node-id="source"]'
    )

    const before = await read(page)
    await page.mouse.move(point.x, point.y)
    await page.mouse.down()

    if (host === 'foldkit') {
      await page
        .getByRole('button', { name: 'Toggle selection for Next' })
        .focus()
      await page.keyboard.press('Space')
    } else {
      await page.evaluate(async (path) => {
        const harness = await import(path)

        return harness.selectOtherNode()
      }, entry)
    }

    await expect
      .poll(async () => {
        const observed16 = await read(page)

        return observed16.state.document.nodes.find(
          (node: { id: string }) => node.id === 'source-next'
        )?.selected
      })
      .toBe(true)
    await page.evaluate(async (path) => {
      const harness = await import(path)
      harness.clearEvents()
    }, entry)
    await page.mouse.move(point.x + 20, point.y)
    await expect
      .poll(async () => {
        const observed17 = await read(page)

        return observed17.changes.find(
          (change: { kind: string }) => change.kind === 'selection-set'
        )
      })
      .toMatchObject({ nodeIds: ['source', 'source-next'], edgeIds: ['edge'] })
    await page.mouse.up()
    const after = await read(page)
    expect(
      after.state.document.nodes.find(
        (node: { id: string }) => node.id === 'source-next'
      )?.position
    ).toEqual(
      before.state.document.nodes.find(
        (node: { id: string }) => node.id === 'source-next'
      )?.position
    )
    expect(
      after.state.document.nodes.find(
        (node: { id: string }) => node.id === 'source'
      )?.position.x
    ).toBe(80)
  })

  if (host === 'vanilla') {
    test('selectNodesOnDrag vanilla preserves the admitted selected group', async ({
      page,
    }) => {
      await mount(page, host, {
        group: true,
        selectNodesOnDrag: true,
        nodeThreshold: 0,
      })

      const point = await center(
        page,
        '[data-testid="flow-node"][data-node-id="source"]'
      )

      await page.mouse.move(point.x, point.y)
      await page.mouse.down()
      await page.mouse.move(point.x + 20, point.y + 10)
      await page.mouse.up()
      const result = await read(page)
      expect(
        result.state.document.nodes
          .filter(
            (node: { id: string }) =>
              node.id === 'source' || node.id === 'source-next'
          )
          .map((node: { position: { x: number; y: number } }) => node.position)
      ).toEqual([
        { x: 80, y: 80 },
        { x: 80, y: 230 },
      ])
      expect(
        result.changes.filter(
          (change: { kind: string }) => change.kind === 'node-positions'
        )
      ).toHaveLength(1)
    })
  }

  test(`nodesConnectable ${host} controlled connection proposal refusal and adoption`, async ({
    page,
  }) => {
    await mount(page, host, { click: true, controlled: true })
    await page.locator(handle('source')).click()
    await page.locator(handle('target')).click()
    await expect
      .poll(async () => {
        const observed18 = await read(page)

        return observed18.changes.filter(
          (change: { kind: string }) => change.kind === 'edge-add'
        ).length
      })
      .toBe(1)
    const observed19 = await read(page)
    expect(observed19.state.document.edges).toEqual([])
    await page.evaluate(async (path) => {
      const harness20 = await import(path)

      return harness20.adoptConnection()
    }, entry)
    await expect
      .poll(async () => {
        const observed21 = await read(page)

        return observed21.state.document.edges.length
      })
      .toBe(1)
  })

  test(`nodesConnectable ${host} active preview and release read replaced target handle`, async ({
    page,
  }) => {
    await mount(page, host, { threshold: 0 })
    const source = await center(page, handle('source'))
    const target = await center(page, handle('target'))
    await page.mouse.move(source.x, source.y)
    await page.mouse.down()
    await page.mouse.move(target.x, target.y)
    await expect
      .poll(async () => {
        const observed22 = await read(page)

        return observed22.preview?.candidate?.target
      })
      .toBe('target')
    await page.evaluate(async (path) => {
      const harness23 = await import(path)

      return harness23.removeHandle('target')
    }, entry)
    await expect
      .poll(async () => {
        const result = await read(page)

        return result.state.document.nodes.find(
          (node: { id: string }) => node.id === 'target'
        )?.handles
      })
      .toEqual([])
    await page.mouse.move(target.x + 1, target.y)
    await expect
      .poll(async () => {
        const observed24 = await read(page)

        return observed24.preview?.candidate?.target === 'target'
      })
      .toBe(false)
    await page.mouse.up()
    const observed25 = await read(page)
    expect(observed25.state.document.edges).toHaveLength(0)
  })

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
