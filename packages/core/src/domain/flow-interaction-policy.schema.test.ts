import { Effect, Schema } from 'effect'
import { describe, expect, it } from 'vitest'

import {
  effectiveConnectability,
  PanOnDragSchema,
  admitsPanButton,
  selectionForDragActivation,
} from './flow-interaction-policy.schema.ts'
import { decodeFlowDocument } from './flow.schema.ts'

const document = Effect.runSync(
  decodeFlowDocument({
    nodes: [
      { id: 'a', label: 'A', position: { x: 0, y: 0 } },
      { id: 'b', label: 'B', position: { x: 100, y: 0 }, selected: true },
    ],
    edges: [{ id: 'e', source: 'a', target: 'b', selected: true }],
  })
)

describe('nodesConnectable', () => {
  describe.each([true, false])('global %s', (global) => {
    it.each([undefined, true, false])('node %s', (local) => {
      const [node] = document.nodes
      expect(node).toBeDefined()

      if (node === undefined) {
        throw new Error('Missing fixture')
      }

      expect(
        effectiveConnectability({
          node: { ...node, connectable: local },
          nodesConnectable: global,
        })
      ).toBe(local ?? global)
    })
  })

  it('rejects absent current nodes', () =>
    expect(
      effectiveConnectability({ node: undefined, nodesConnectable: true })
    ).toBeFalsy())
})

describe('selectNodesOnDrag', () => {
  it('proposes additive membership and selected edges including unchanged membership', () => {
    for (const node of document.nodes) {
      expect(
        selectionForDragActivation({
          document,
          nodeId: node.id,
          selectNodesOnDrag: true,
        })
      ).toStrictEqual({
        kind: 'selection-set',
        nodeIds: node.id === 'a' ? ['a', 'b'] : ['b'],
        edgeIds: ['e'],
      })
    }
  })
})

describe('panOnDrag', () => {
  it.each(
    [true, false, [], [0, 1, 2, 3, 4], [2, 2]].map((value) => ({ value }))
  )('decodes $value', ({ value }) =>
    expect(Schema.decodeUnknownSync(PanOnDragSchema)(value)).toStrictEqual(
      value
    )
  )

  it.each([[-1], [5], [0.5], ['2'], null].map((value) => ({ value })))(
    'rejects $value',
    ({ value }) =>
      expect(() => Schema.decodeUnknownSync(PanOnDragSchema)(value)).toThrow(
        /Expected/u
      )
  )

  it('uses membership and primary boolean semantics', () => {
    expect(
      [0, 1, 2, 3, 4].map((button) =>
        admitsPanButton({ panOnDrag: true, button })
      )
    ).toStrictEqual([true, false, false, false, false])
    expect(admitsPanButton({ panOnDrag: [], button: 0 })).toBeFalsy()
    expect(admitsPanButton({ panOnDrag: [2, 2], button: 2 })).toBeTruthy()
  })
})
