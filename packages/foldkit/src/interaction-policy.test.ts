import {
  decodeFlowDocument,
  NodeIdSchema,
  HandleIdSchema,
  PanOnDragSchema,
} from '@flow/core'
import { Effect, Schema } from 'effect'
import { describe, expect, it } from 'vitest'

import {
  initialModel,
  update,
  Message,
  defaultInteractionOptions,
} from './graph.ts'

const document = Effect.runSync(
  decodeFlowDocument({
    nodes: [
      {
        id: 'source',
        label: 'Source',
        position: { x: 0, y: 0 },
        handles: [{ id: 'out', kind: 'source', side: 'right' }],
      },
      {
        id: 'target',
        label: 'Target',
        position: { x: 200, y: 0 },
        handles: [{ id: 'in', kind: 'target', side: 'left' }],
      },
    ],
    edges: [],
  })
)

const activate = (id: string, handle: string) =>
  Message.ActivateHandle({
    nodeId: NodeIdSchema.make(id),
    handleId: HandleIdSchema.make(handle),
  })

describe('nodesConnectable', () => {
  describe.each([true, false])('global %s', (global) => {
    it.each([undefined, true, false])('node %s', (local) => {
      let model = initialModel(
        {
          ...document,
          nodes: document.nodes.map((node) => ({
            ...node,
            connectable: local,
          })),
        },
        { x: 0, y: 0, zoom: 1 },
        ['target'],
        'uncontrolled',
        'uncontrolled',
        'full',
        { ...defaultInteractionOptions, nodesConnectable: global }
      )

      ;({ model } = update(model, activate('source', 'out')))
      const result = update(model, activate('target', 'in'))
      expect(result.model.document.edges).toHaveLength(
        (local ?? global) ? 1 : 0
      )
    })
  })

  it('retains an independently empty allow list', () => {
    const model = initialModel(document, { x: 0, y: 0, zoom: 1 })
    expect(
      update(
        update(model, activate('source', 'out')).model,
        activate('target', 'in')
      ).model.document.edges
    ).toStrictEqual([])
  })

  it('revalidates current source and target on completion', () => {
    for (const id of ['source', 'target']) {
      const model = initialModel(document, { x: 0, y: 0, zoom: 1 }, ['target'])
      const started = update(model, activate('source', 'out')).model

      const replaced = {
        ...started,
        document: {
          ...document,
          nodes: document.nodes.map((node) =>
            node.id === id ? { ...node, connectable: false } : node
          ),
        },
      }

      expect(
        update(replaced, activate('target', 'in')).model.document.edges
      ).toStrictEqual([])
    }
  })

  it('controlled completion proposes without adopting', () => {
    const model = initialModel(
      document,
      { x: 0, y: 0, zoom: 1 },
      ['target'],
      'controlled'
    )

    const result = update(
      update(model, activate('source', 'out')).model,
      activate('target', 'in')
    )

    expect(result.model.document.edges).toStrictEqual([])
    expect(result.outMessage).toBeDefined()
  })
})

const nodeDown = () =>
  Message.PointerDown({
    pointerId: 1,
    clientX: 10,
    clientY: 20,
    nodeId: 'source',
    handleId: null,
    edgeId: null,
    endpoint: null,
    direction: null,
  })

describe('selectNodesOnDrag', () => {
  it.each([0, 8])(
    'selects only at activation with threshold %s',
    (threshold) => {
      const model = initialModel(
        document,
        { x: 0, y: 0, zoom: 1 },
        [],
        'uncontrolled',
        'uncontrolled',
        'full',
        {
          ...defaultInteractionOptions,
          selectNodesOnDrag: true,
          nodeDragThreshold: threshold,
        }
      )

      const down = update(model, nodeDown())

      expect(down.model.document.nodes[0]?.selected === true).toBe(
        threshold === 0
      )

      if (threshold === 0) {
        return
      }

      expect(down.outMessage).toBeUndefined()

      const equal = update(
        down.model,
        Message.NodeDragMoved({
          pointerId: 1,
          clientX: 18,
          clientY: 20,
          flowX: 18,
          flowY: 20,
        })
      )

      expect(equal.outMessage).toBeUndefined()

      const active = update(
        equal.model,
        Message.NodeDragMoved({
          pointerId: 1,
          clientX: 19,
          clientY: 20,
          flowX: 19,
          flowY: 20,
        })
      )

      expect(active.model.document.nodes[0]?.selected).toBeTruthy()
    }
  )

  it.each([true, false])(
    'controlled proposal retains document, selectable=%s',
    (selectable) => {
      const current = {
        ...document,
        nodes: document.nodes.map((node) => ({ ...node, selectable })),
      }

      const model = initialModel(
        current,
        { x: 0, y: 0, zoom: 1 },
        [],
        'controlled',
        'uncontrolled',
        'full',
        {
          ...defaultInteractionOptions,
          selectNodesOnDrag: true,
          nodeDragThreshold: 0,
        }
      )

      const result = update(model, nodeDown())
      expect(result.model.document).toBe(current)
      expect(result.model.pointerSession?.kind).toBe('node-drag')
      expect(result.outMessage !== undefined).toBe(selectable)
    }
  )
})

describe('panOnDrag', () => {
  it.each(
    [true, false, [], [1, 2], [2, 2], [3, 4]].map((value) => ({ value }))
  )('button membership $value', ({ value }) => {
    const panOnDrag = Schema.decodeUnknownSync(PanOnDragSchema)(value)

    const model = initialModel(
      document,
      { x: 0, y: 0, zoom: 1 },
      [],
      'uncontrolled',
      'uncontrolled',
      'full',
      { ...defaultInteractionOptions, panOnDrag }
    )

    for (const button of Schema.decodeUnknownSync(
      Schema.Array(Schema.Literals([0, 1, 2, 3, 4]))
    )([0, 1, 2, 3, 4])) {
      const result = update(
        model,
        Message.GestureDown({
          button,
          pointerId: 1,
          clientX: 0,
          clientY: 0,
          nodeId: null,
          direction: null,
          allowPan: true,
          screenX: 0,
          screenY: 0,
        })
      )

      const admitted =
        panOnDrag === true
          ? button === 0
          : panOnDrag !== false && panOnDrag.includes(button)

      expect(result.model.gestureSession?.kind === 'viewport-pan').toBe(
        admitted
      )
      expect(result.model.gestureSession?.kind === 'selection').toBe(
        !admitted && button === 0
      )
    }
  })

  it('omitted public button remains primary and controlled viewport stays accepted', () => {
    const model = initialModel(
      document,
      { x: 0, y: 0, zoom: 1 },
      [],
      'uncontrolled',
      'controlled',
      'full',
      { ...defaultInteractionOptions, panOnDrag: true }
    )

    const down = update(
      model,
      Message.GestureDown({
        pointerId: 1,
        clientX: 0,
        clientY: 0,
        nodeId: null,
        direction: null,
        allowPan: true,
        screenX: 0,
        screenY: 0,
      })
    )

    expect(down.model.gestureSession?.kind).toBe('viewport-pan')

    const moved = update(
      down.model,
      Message.GestureMoved({
        pointerId: 1,
        flowX: 30,
        flowY: 20,
        screenX: 30,
        screenY: 20,
      })
    )

    expect(moved.model.viewport).toStrictEqual(model.viewport)
  })
})
