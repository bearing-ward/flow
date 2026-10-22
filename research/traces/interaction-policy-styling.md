# Interaction policy styling

## Reference contract and baseline

The pinned revision is `0a1f9575b25679f2880175de8d3eae21aedde921`. NodeWrapper resolves per-node flags before its pointer-event decision at `packages/react/src/components/NodeWrapper/index.tsx:64` and `packages/react/src/components/NodeWrapper/index.tsx:90`. Its style chooses all or none at `packages/react/src/components/NodeWrapper/index.tsx:206`. Draggable nodes receive the no-pan class at `packages/react/src/components/NodeWrapper/index.tsx:191`. Edges become inactive only without selection or an onClick handler at `packages/react/src/components/EdgeWrapper/index.tsx:194`. The upstream CSS gives active edges visibleStroke at `packages/system/src/styles/init.css:127`, inactive edges none at `packages/system/src/styles/init.css:144`, and handles none until connection admission at `packages/system/src/styles/init.css:233` and `packages/react/src/components/Handle/index.tsx:265`.

The instrumented baseline ran every Interaction case in declaration order. Temporary afterEach attachments recorded native targets, computed styles, node geometry, and viewport transforms without changing assertions. With original expected-failure classifications, Vanilla and Vue retain the viewport from UP-127-048 at (-999, 150). Node 1 is at x=-749. UP-127-053 presses html at (-674, 174), and UP-127-055 never reaches the node. Foldkit stays at (0, 0), and those two cases already pass. A separate ordinary-failure run reproduced auto instead of none/all on nodes, none instead of visibleStroke on enabled edges, and auto instead of none on the disabled source handle. Ordinary failures restart a Playwright worker, so they cannot establish the retained-page knock-on sequence.

FlowRenderer suppresses pan while the selection key is held at `packages/react/src/container/FlowRenderer/index.tsx:99`, independently of Pane gating selection on elementsSelectable at `packages/react/src/container/Pane/index.tsx:94`. The early middle-button exception in the upstream pan filter at `packages/system/src/xypanzoom/filter.ts:39` precedes no-pan filtering.

## Browser and public entry points

The real example browser route passes through `apps/shared/upstream/vite.ts:9`, rewrites to upstream.html, and loads the host fixture at `apps/vanilla/upstream.html:10`, `apps/vue/upstream.html:10`, and `apps/foldkit/upstream.html:10`. The fixture branches to the example host at `apps/vanilla/src/upstream-fixture.ts:22`, `apps/vue/src/upstream-fixture.ts:22`, and `apps/foldkit/src/upstream-fixture.ts:38`.

The decoded Interaction example at `packages/conformance/src/upstream-examples/interaction.ts:5` starts with all three interactivity switches false. The shared panel dispatches public option changes at `apps/shared/upstream/examples.ts:62`. FlowInteractivity resolves defaults at `packages/core/src/domain/flow-interactivity.ts:28`. Per-node draggable and selectable flags override global switches at `packages/core/src/domain/flow-interactivity.ts:52` and `packages/core/src/domain/flow-interactivity.ts:58`. Handle start/end admission derives from node and handle flags at `packages/core/src/domain/flow-interactivity.ts:80`.

## Vanilla production path

The example mounts real callbacks at `apps/vanilla/src/upstream-examples-fixture.ts:48` and remounts with the current viewport when capture changes at `apps/vanilla/src/upstream-examples-fixture.ts:124`. Accepted controlled document changes return through controller.update at `apps/vanilla/src/upstream-examples-fixture.ts:85`.

The host maps callback presence, effective selection, and dragging to wrapper styles and classes at `apps/vanilla/src/mount-flow.ts:1776`. Runtime interactivity patches refresh mounted nodes, handles, and edges at `apps/vanilla/src/mount-flow.ts:5222`. Node positions come from graph absolute geometry at `apps/vanilla/src/mount-flow.ts:1707`. Edge presentation reads the current selection switch and click callback at `apps/vanilla/src/mount-flow.ts:3436` and applies inactive/selectable classes at `apps/vanilla/src/edge-renderer.ts:1016`. Inline node policy retains explicit user declarations at `apps/vanilla/src/mount-flow.ts:1804`. Edge CSS and the inherited interaction path apply at `apps/vanilla/src/style.css:472` and `apps/vanilla/src/style.css:350`. Disabled handles no longer override their policy with auto at `apps/vanilla/src/style.css:461`.

Native pointer input reaches the canvas admission boundary at `apps/vanilla/src/mount-flow.ts:9930`. The selection-key guard rejects the disabled Shift gesture before a viewport-pan session. Disabled node bodies instead hit the viewport and bubble to the pane, so ordinary pan remains admitted.

## Vue production path

The example forwards optional node and edge callbacks at `apps/vue/src/upstream-examples-fixture.ts:115` and acknowledges controlled changes at `apps/vue/src/upstream-examples-fixture.ts:127`.

The adapter declares rendering-sensitive callback props at `packages/vue/src/flow-canvas.ts:972`. Vue can skip an update when only an emit listener changes. The callback-only native fixture reproduced stale none before these props and passed after the repair. The adapter reads callback presence at `packages/vue/src/flow-canvas.ts:1174` and `packages/vue/src/flow-canvas.ts:1182`. The node renderer resolves positions and size at `packages/vue/src/flow-canvas.ts:8798` and sets pointer events before user styles. The edge renderer sets visibleStroke or none at `packages/vue/src/flow-canvas.ts:9649`. CSS resolves the edge's active and inactive classes at `packages/vue/src/style.css:906` and `packages/vue/src/style.css:909`. Its interaction path inherits at `packages/vue/src/flow-canvas.ts:9282`. Handle CSS retains disabled none and enables connectable handles at `packages/vue/src/style.css:900`.

Native pane input reaches `packages/vue/src/flow-canvas.ts:8288`. Selection requires elementsSelectable, while selectionKeyHeld independently blocks pan at `packages/vue/src/flow-canvas.ts:8354`. Keyboard observation and blur/disposal ownership stay in the existing Vue lifecycle.

## Foldkit production path

The example maps the omitted upstream panOnDrag to true at `apps/foldkit/src/upstream-examples-fixture.ts:86`. A rendered-model probe found the previous false default with selectionKeyPressed=false while native input hit the viewport. This was a fixture default mismatch, not a pointer-capture failure. The example embeds createProgram at `apps/foldkit/src/upstream-examples-fixture.ts:60` and feeds controlled document acknowledgements back through ReplaceDocument at `apps/foldkit/src/upstream-examples-fixture.ts:215`. Capture changes call the public callback client's set method at `apps/foldkit/src/upstream-examples-fixture.ts:258`.

The public client at `packages/foldkit/src/interaction-handlers.ts:23` retains functions outside Model. It sends Boolean callback presence through the typed HostAction at `packages/foldkit/src/interaction-handlers.ts:35`. The application routes it at `packages/foldkit/src/application.ts:2240` and the graph reducer stores it at `packages/foldkit/src/graph.ts:3262`. Graph model and message schemas contain only decoded values. The view combines effective interactivity and callback presence for the node style at `packages/foldkit/src/graph.ts:7273`, and edge classes select visibleStroke or none through `packages/foldkit/src/style.css:382` and `packages/foldkit/src/style.css:776`. User node styles retain upstream precedence. The shared edge hit target inherits at `packages/foldkit/src/graph.ts:5783`. Handle CSS applies disabled none at `packages/foldkit/src/style.css:347`.

Existing Foldkit pane admission already checks selectionKeyPressed. No new scheduler, FIFO, acknowledgement, or gesture owner is introduced. Callback event records return on interactionEvents, are decoded once by the client, and are delivered to the current matching callback. set replaces the callbacks, and dispose unsubscribes and clears presence. Optional callbacks retain the existing structured logging and span names for presence and failures. Pointer moves produce no new normal logs. Collector-side export is unverified.

## Test paths and evidence boundary

The unchanged Cypress port at `apps/shared-e2e/upstream-cypress/interaction.ts:16` uses one persistent page at `apps/shared-e2e/upstream-cypress/helpers.ts:28`. It drives native CDP mouse actions through `apps/shared-e2e/upstream-cypress/helpers.ts:385`. Forced Cypress clicks take the separate synthetic dispatch path at `apps/shared-e2e/upstream-cypress/helpers.ts:274`. A source match or a synthetic forced click does not prove native hit testing.

The added browser contract at `apps/shared-e2e/interaction-policy-contract.ts:3` drives native mouse drags and callback enable/disable through the real example. It asserts that disabled node bodies pan the pane, callbacks enable hit testing, and disabled Shift selection preserves the viewport. Each host runs it in its own interaction-policy.e2e.ts. The Vue-specific callback-only fixture keeps every graph prop stable to check callback-presence changes independently.

## Conformity and deviations

Conformity is bounded to the unchanged pinned Cypress and Playwright ports, local Chromium native mouse/CDP input, computed styles, retained transforms, and the selected interaction suites. Acceptance counts are recorded in [Plan 136](../../plans/136-cypress-interaction-policy.md).

Intentionally different internally: framework-owned lifecycle and DOM code, Effect workflows, Foldkit's typed event ports and callback client, and controlled document acknowledgements. Functions never enter the Foldkit Model. Existing non-interactive edge labels, Vanilla shared-SVG stacking, hidden Foldkit toolbars, and marker IDs retain their documented differences.

Unverified: live React runtime comparison, other browser engines, physical devices, full-profile integration/release acceptance, and collector-side OTLP delivery. The focused verifier is not a broad parity claim.
