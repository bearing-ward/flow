import { Schema } from 'effect'

import type { SelectionSetChange } from './flow-runtime.schema.ts'
import type { NodeId } from './flow-values.ts'
import type { FlowDocument, FlowNode } from './flow.schema.ts'

export const MouseButtonSchema = Schema.Literals([0, 1, 2, 3, 4])

export type MouseButton = typeof MouseButtonSchema.Type

export const PanOnDragSchema = Schema.Union([
  Schema.Boolean,
  Schema.Array(MouseButtonSchema),
])

export type PanOnDrag = typeof PanOnDragSchema.Type

export const effectiveConnectability = ({
  node,
  nodesConnectable,
}: {
  readonly node: FlowNode | undefined
  readonly nodesConnectable: boolean
}): boolean => node !== undefined && (node.connectable ?? nodesConnectable)

export const selectionForDragActivation = ({
  document,
  nodeId,
  selectNodesOnDrag,
}: {
  readonly document: FlowDocument
  readonly nodeId: NodeId
  readonly selectNodesOnDrag: boolean
}): SelectionSetChange | undefined => {
  const node = document.nodes.find((candidate) => candidate.id === nodeId)

  if (!selectNodesOnDrag || node === undefined || node.selectable === false) {
    return undefined
  }

  return {
    kind: 'selection-set',
    nodeIds: document.nodes
      .filter(
        (candidate) =>
          candidate.selectable !== false &&
          (candidate.id === nodeId || candidate.selected === true)
      )
      .map((candidate) => candidate.id),
    edgeIds: document.edges
      .filter((edge) => edge.selected === true)
      .map((edge) => edge.id),
  }
}

export const admitsPanButton = ({
  panOnDrag,
  button,
}: {
  readonly panOnDrag: PanOnDrag
  readonly button: number
}): boolean =>
  panOnDrag === true || panOnDrag === false
    ? panOnDrag && button === 0
    : panOnDrag.some((allowed) => allowed === button)
