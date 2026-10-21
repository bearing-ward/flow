# Node input after the upstream Playwright port

## Entry points and evidence

The public fixture is `/upstream/nodes/general`. Its decoded document and options are `packages/conformance/src/upstream-generic/nodes/general.ts:4`. The options retain `nodeDragThreshold: 0`, `deleteKeyCode: 'd'`, and `multiSelectionKeyCode: 's'`. No imported artifact or upstream assertion changes.

The pinned reference is xyflow commit `0a1f9575b25679f2880175de8d3eae21aedde921`. These are source traces and executions of the ported contracts against Flow. No live React application was run.

## Reference selection and bounds

React NodeWrapper installs its click handler at `packages/react/src/components/NodeWrapper/index.tsx:217`. The handler at `packages/react/src/components/NodeWrapper/index.tsx:108` selects directly when drag selection is disabled, the node cannot drag, or the threshold is positive. For a draggable threshold-zero node with the default `selectNodesOnDrag: true` at `packages/react/src/store/initialState.ts:128`, selection instead occurs on drag start.

XYDrag starts immediately for threshold zero at `packages/system/src/xydrag/XYDrag.ts:316`. `startDrag` calls `onNodeMouseDown` when selectable and drag selection is enabled at `packages/system/src/xydrag/XYDrag.ts:282`. React's `useDrag` connects that callback to `handleNodeClick` at `packages/react/src/hooks/useDrag.ts:42`. The selection helper at `packages/react/src/components/Nodes/utils.ts:13` hides previous selection bounds and selects the node through the store. NodeWrapper renders `node.selected` as a class at `packages/react/src/components/NodeWrapper/index.tsx:195`.

Pane release sets `nodesSelectionActive` from the selected node count at `packages/react/src/container/Pane/index.tsx:349`. FlowRenderer mounts NodesSelection at `packages/react/src/container/FlowRenderer/index.tsx:131`. NodesSelection derives measured bounds from selected internal nodes at `packages/react/src/components/NodesSelection/index.tsx:24`, keeps the bounds after user selection ends at `packages/react/src/components/NodesSelection/index.tsx:54`, and renders the rectangle at `packages/react/src/components/NodesSelection/index.tsx:92`. It owns a separate drag handler. Middle-button input on nodes, edges, and selection bounds is admitted by the pan filter at `packages/system/src/xypanzoom/filter.ts:38`.

## Vanilla production path

The fixture calls `mountFlow` at `apps/vanilla/src/upstream-fixture.ts:35`. The reusable entry is `apps/vanilla/src/mount-flow.ts:13840`. Node pointer admission at `apps/vanilla/src/mount-flow.ts:8961` captures the wrapper and activates threshold zero immediately at `apps/vanilla/src/mount-flow.ts:9047`.

Before this repair, release selected only a pending drag, while every activated drag suppressed its trailing click. The threshold-zero stationary press therefore had no remaining selection path. Release now distinguishes stationary client-space travel at `apps/vanilla/src/mount-flow.ts:9214` and selects at `apps/vanilla/src/mount-flow.ts:9297`. It retains the existing drag completion and publication. `operations.publishChange` applies selection at `apps/vanilla/src/mount-flow.ts:8206`; reconciliation calls `applyNodeInteractionState` at `apps/vanilla/src/mount-flow.ts:7920`, which renders the selected class at `apps/vanilla/src/mount-flow.ts:1745`. The `d` deletion case consequently receives a selected node through the existing deletion path.

Shift selection release at `apps/vanilla/src/mount-flow.ts:9646` uses the existing core rectangle-selection contract. The old path removed its temporary overlay without retaining a bounds presentation. It now retains presentation state at `apps/vanilla/src/mount-flow.ts:9710`. `renderSelectionBounds` at `apps/vanilla/src/mount-flow.ts:3901` uses `graphBounds` for selected nodes and renders a viewport child, so viewport transforms move it with the nodes. Reconciliation refreshes it at `apps/vanilla/src/mount-flow.ts:4007`. The pan button policy at `apps/vanilla/src/mount-flow.ts:1098` admits the middle button, and pane admission allows its events over graph elements.

## Vue production path

The fixture mounts FlowCanvas at `apps/vue/src/upstream-fixture.ts:76` and supplies the unchanged threshold at `apps/vue/src/upstream-fixture.ts:58`. Pointer admission is `packages/vue/src/flow-canvas.ts:6382`. The existing click path at `packages/vue/src/flow-canvas.ts:2778` reads the pre-press selection and publishes its change independently of threshold-zero drag activation. Click selection and `d` deletion already pass the two ported cases in the baseline.

Selection release at `packages/vue/src/flow-canvas.ts:7792` now retains the bounds presentation before publishing the existing selection change. `publish` at `packages/vue/src/flow-canvas.ts:2420` owns the existing uncontrolled document update. The rendered bounds at `packages/vue/src/flow-canvas.ts:10400` use the selected nodes' measured graph geometry and project their coordinates through the active viewport. The button policy at `packages/vue/src/flow-canvas.ts:8285` admits the middle button, including when the event starts over a draggable node. Node and pane clicks dismiss the retained bounds.

## Foldkit production path

The fixture composes the runtime at `apps/foldkit/src/upstream-fixture.ts:61`. `classifyPress` at `packages/foldkit/src/graph.ts:6615` routes primary node presses into the existing native FIFO and routes middle presses to viewport panning. Threshold-zero release uses `finishPointer` at `packages/foldkit/src/graph.ts:2163`; `nodeDragMoved` at `packages/foldkit/src/graph.ts:1967` leaves a stationary click eligible. The mouse observer at `packages/foldkit/src/mouse-observation.ts:141` queues the node click, and `selectClickedNode` at `packages/foldkit/src/graph.ts:3122` updates the accepted document. The baseline browser probe observed selected stacking and retained wrapper focus. The failure was missing markup, repaired at `packages/foldkit/src/graph.ts:7324`, rather than missing selection state.

Keyboard input emits DeleteSelected at `packages/foldkit/src/canvas-input.ts:70`. The application publishes the selected ids at `packages/foldkit/src/application.ts:2649` through `keyboardDeleteRequests` at `packages/foldkit/src/application.ts:824`. The upstream fixture previously had no subscriber to complete that protocol. It now creates the existing delete client at `apps/foldkit/src/upstream-fixture.ts:99`. The client subscribes to keyboard requests at `packages/foldkit/src/delete-approval.ts:506` and performs the existing approval/edit workflow. Fixture disposal calls the client, which disposes its runtime.

Selection release at `packages/foldkit/src/graph.ts:4196` applies the existing selection set and retains the bounds state at `packages/foldkit/src/graph.ts:4243`. The view derives bounds at `packages/foldkit/src/graph.ts:7559` and renders them inside the transformed viewport. Core owns selection membership at `packages/core/src/domain/flow-visibility.schema.ts:100`, selection application at `packages/core/src/domain/flow-runtime.schema.ts:1039`, and measured absolute bounds at `packages/core/src/domain/flow-graph.ts:234`. Those contracts do not change.

## Test paths

The unchanged ported tests are `apps/shared-e2e/upstream/nodes.ts:15`, `apps/shared-e2e/upstream/nodes.ts:23`, `apps/shared-e2e/upstream/nodes.ts:57`, and `apps/shared-e2e/upstream/nodes.ts:192`. Each host runner registers that same contract through its selector adapter. Expected failures are disabled for these entries by setting their ledger status to pass. The React-only guard on the middle-button case remains metadata and does not skip any Flow host.

The additional host suites are `apps/vanilla/e2e/node-input.e2e.ts:1`, `apps/vue/e2e/node-input.e2e.ts:1`, and `apps/foldkit/e2e/node-input.e2e.ts:1`. Native mouse down/up proves zero-threshold activation, selection, focus, and unchanged node geometry. Foldkit also selects through its explicit control before pressing `d`, which isolates the missing keyboard-delete client from click selection. The shared regression at `apps/shared-e2e/node-input-contract.ts:3` checks the rendered union of the three selected nodes, a literal 100-pixel middle pan, preserved dimensions and selection, and dismissal on a node click. These tests use browser input; the existing node-threshold suites separately include synthetic capture and publication proofs.

## Conformity and deviations

The unchanged complete upstream runners pass all four scoped cases in every host. The additional native regressions remain partially verified. Vanilla's affected suite has eight existing-test failures and one new-test failure, detailed in Plan 127. The saved verifier was not run after the required compatibility stop.

Proposed architecture, with acceptance blocked: Flow reuses core measured graph bounds and host viewport panning, with a non-intercepting bounds overlay. It does not copy React's separate rectangle drag handler. Vanilla selects the stationary zero-threshold release through its existing release-selection policy rather than adding selection to drag-start publication. The affected-suite run demonstrates that this conflicts with existing Flow selection and publication expectations. Implementation stopped without changing those tests. The ported tests observe selection after click, not React's precise selection timing on pointerdown.

Unverified behavior includes direct primary-button dragging of the bounds rectangle, live-reference parity, other browser engines, and the unported Cypress phases 127 and 128. No OpenTelemetry collector delivery is claimed; existing selection, edit, and lifecycle spans remain the observability boundary.
