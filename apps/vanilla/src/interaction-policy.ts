import { decodeFlowDocument } from '@flow/core'
import { mountFlow } from '@flow/vanilla'
import { Effect } from 'effect'

import '@flow/vanilla/style.css'

const graphDocument = Effect.runSync(
  decodeFlowDocument({
    nodes: [
      {
        id: 'source',
        label: 'Source',
        position: { x: 80, y: 80 },
        connectable: true,
        handles: [{ id: 'out', kind: 'source', side: 'right' }],
      },
      {
        id: 'target',
        label: 'Target',
        position: { x: 380, y: 180 },
        connectable: true,
        handles: [{ id: 'in', kind: 'target', side: 'left' }],
      },
      {
        id: 'disabled',
        label: 'Connections disabled',
        position: { x: 80, y: 300 },
        handles: [{ id: 'out', kind: 'source', side: 'right' }],
      },
    ],
    edges: [],
  })
)

const root = document.querySelector<HTMLElement>('#app')

if (root === null) {
  throw new Error('Missing canvas container')
}

const controller = mountFlow(root, graphDocument, {
  documentMode: 'uncontrolled',
  nodesConnectable: false,
  selectNodesOnDrag: true,
  panOnDrag: [1, 2],
  connectOnClick: true,
  viewport: {
    mode: 'uncontrolled',
    initial: { x: 0, y: 0, zoom: 1 },
    limits: { minZoom: 0.5, maxZoom: 2 },
  },
})

window.addEventListener('beforeunload', () => controller.destroy(), {
  once: true,
})
