import { decodeFlowDocument } from '@flow/core'
import { createProgram, defaultInteractionOptions } from '@flow/foldkit'
import type { ports } from '@flow/foldkit'
import { Effect } from 'effect'
import { Runtime } from 'foldkit'

import '@flow/foldkit/style.css'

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

const program = Runtime.embed<typeof ports, never, 'Element'>(
  createProgram(
    root,
    graphDocument,
    { x: 0, y: 0, zoom: 1 },
    ['target'],
    'uncontrolled',
    'uncontrolled',
    {},
    undefined,
    undefined,
    {
      ...defaultInteractionOptions,
      nodesConnectable: false,
      selectNodesOnDrag: true,
      panOnDrag: [1, 2],
    }
  )
)

window.addEventListener('beforeunload', () => program.dispose(), { once: true })
