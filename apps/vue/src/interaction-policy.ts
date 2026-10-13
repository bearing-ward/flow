import { decodeFlowDocument } from '@flow/core'
import { FlowCanvas } from '@flow/vue'
import { Effect } from 'effect'
import { createApp, h } from 'vue'

import '@flow/vue/style.css'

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

const app = createApp({
  render: () =>
    h(FlowCanvas, {
      defaultDocument: graphDocument,
      nodesConnectable: false,
      selectNodesOnDrag: true,
      panOnDrag: [1, 2],
      connectOnClick: true,
    }),
})

app.mount(root)

window.addEventListener('beforeunload', () => app.unmount(), { once: true })
