# Plan 136: Interaction policy styling (upstream Cypress follow-up)

## Problem and scope

Map disabled global switches and conditional callback presence through public APIs. The following observations describe the baseline. UP-127-048 passes its absence-of-marquee assertion but pans the disabled graph in Vanilla and Vue; subsequent tests begin offscreen. The downstream failures therefore need a pane-admission investigation before any independent drag, selection, or connection diagnosis. Foldkit has no public callback-presence rendering prop.

These are observed phase 127 failures against the pinned Cypress contracts. Product behavior was not changed by Plan 134. The ledger contains the upstream and Flow declaration locations. Native inputs, elementsFromPoint, rendered geometry, and styles are saved in `research/catalogs/upstream-cypress-evidence.json`.

| Case | Upstream title | Host | Observed boundary |
| --- | --- | --- | --- |
| UP-127-043 | tries to select a node by click | vanilla | With all three interactivity switches false, the measured Node 1 wrapper computes pointer-events:auto, not none. |
| UP-127-043 | tries to select a node by click | vue | With all three interactivity switches false, Node 1 computes pointer-events:auto, not none. |
| UP-127-043 | tries to select a node by click | foldkit | With all interactivity switches false, Node 1 computes pointer-events:auto, not none. |
| UP-127-046 | allows node clicks when enabled | vanilla | After the capture-element-click checkbox enables the mounted callbacks, Node 1 still computes pointer-events:auto, not all. |
| UP-127-046 | allows node clicks when enabled | vue | After enabling the capture callbacks through reactive props, Node 1 computes pointer-events:auto, not all. |
| UP-127-046 | allows node clicks when enabled | foldkit | Enabling the capture checkbox leaves Node 1 at pointer-events:auto rather than all; Foldkit has event output ports but no callback-presence rendering prop. |
| UP-127-047 | allows edge clicks when enabled | vanilla | After callback enablement, the first edge wrapper still computes pointer-events:none, not visibleStroke. |
| UP-127-047 | allows edge clicks when enabled | vue | After enabling capture callbacks, the first edge wrapper computes pointer-events:none, not visibleStroke. |
| UP-127-047 | allows edge clicks when enabled | foldkit | The first edge SVG computes pointer-events:none rather than visibleStroke after the capture checkbox; callback-presence rendering has no public Foldkit prop. |
| UP-127-049 | tries to connect to nodes | vanilla | With nodesConnectable=false, Node 3 source handle computes pointer-events:auto, not none. |
| UP-127-049 | tries to connect to nodes | vue | With nodesConnectable=false, Node 3 source handle computes pointer-events:auto, not none. |
| UP-127-049 | tries to connect to nodes | foldkit | With nodesConnectable=false, Node 3 source handle computes pointer-events:auto, not none. |
| UP-127-053 | drags a node | vanilla | The earlier disabled-selection Shift gesture in UP-127-048 panned nodes left; this drag begins on offscreen Node 1 and hits html, so its retained transform is unchanged. This depends on pane admission, not a new independent drag diagnosis. |
| UP-127-053 | drags a node | vue | The disabled-selection Shift gesture in UP-127-048 panned nodes offscreen; this drag starts on html at the retained Node 1 coordinates, leaving its transform unchanged. |
| UP-127-055 | selects a node by click | vanilla | After UP-127-048 moved Node 1 offscreen, the ordinary native node click cannot become actionable; the selected assertion is not reached. |
| UP-127-055 | selects a node by click | vue | UP-127-048 moved Node 1 left of the viewport, so its ordinary click never becomes actionable; the selection assertion is not reached. |

## Execution

1. Read each ledger entry, its pinned source, and its diagnostic receipt. Run the complete corresponding spec sequence through `/upstream-examples/<name>`; these Cypress files preserve page state across cases.
2. Temporarily rate the target case as pass to reproduce its unchanged assertion as an ordinary failure. Prove prerequisite state and pointer targets before attributing a new defect. Record the exact received value and any earlier case that blocked the intended state.
3. Trace the public browser entry, accepted document, geometry, DOM effects, and rendered output with exact source locations. Keep production and synthetic test paths separate. Follow `docs/standards.md` and existing observability ownership.
4. Implement only the proven repair in the appropriate package or host. Keep titles, assertions, numbers, commands, default release positions, and source timing unchanged. Add a focused regression only when the upstream case does not prove the cause.
5. Update only proven ledger outcomes. Retain unresolved failures and existing documented deviations. Add verification scope without removing any prior checks or browser files.

## Acceptance

Run each complete affected host runner with `--repeat-each=3`, then the saved focused verifier. Use `scripts/with-flow-browser-lock.sh` and `--workers=1` for every browser invocation. Preserve every previously passing contract. Report ordinary passes, expected failures, skipped cases, unexpected results, and differences between repeats. Remap shifted trace citations and run `bun run research:check-traces`. Commit or publish only with the authority granted for the follow-up.

## Instrumented baseline and root causes

The baseline is main `6c934d7`. An ordinary-failure run temporarily set the six scoped cases to pass without changing their assertions. Vanilla reproduced four style failures plus the worker-restart-dependent edge-selection failure. Vue reproduced the four style failures. Foldkit reproduced the same four style failures. Ordinary failures restart the worker and rerun beforeAll, so their later passing cases do not establish the shared-page sequence.

A second run retained the original ledger and attached computed styles, rendered bounds, viewport transforms, and native pointer targets after every Interaction case. All 21 outcomes matched the original classifications in every host. Vanilla and Vue changed their viewport from (0, 0) to (-999, 150) in UP-127-048 while creating no marquee. Node 1 then had x=-749. UP-127-053 pressed html at (-674, 174), and UP-127-055 could not reach the node. Foldkit retained (0, 0), and both later cases already passed.

The source decides the pane policy unambiguously. Pinned `packages/react/src/container/FlowRenderer/index.tsx:99` passes `panOnDrag={!selectionKeyPressed && panOnDrag}` independently of `packages/react/src/container/Pane/index.tsx:94` gating selection on elementsSelectable. Vanilla and Vue now suppress pane pan while the configured selection key is held. Foldkit already did this. A native pane regression also found a Foldkit port configuration bug. The hit target was the viewport, but a temporary rendered-model probe showed panOnDrag=false and selectionKeyPressed=false. The example fixture had inherited Foldkit's public false default instead of upstream's true default. The fixture now forwards options.panOnDrag ?? true, matching the existing generic fixture without changing Foldkit's public default. The probe was removed before acceptance. The node and edge styles were separate defects in every host. Handles explicitly re-enabled auto hit testing instead of inheriting disabled connectability.

The full browser, public API, state, geometry, DOM, acknowledgement, and test paths are in [the research trace](../research/traces/interaction-policy-styling.md). Baseline receipts are `/tmp/plan136-baseline-{host}.json` for ordinary failures and `/tmp/plan136-sequence-{host}.json` for the retained-page sequence. Temporary afterEach instrumentation was removed before acceptance.

## Public signal and styling

Vanilla uses its existing mount callbacks. Vue declares rendering-sensitive callbacks as props. Vue skips component updates for listeners declared only in emits, which left a disabled node at none when only onNodeClick changed. The added callback-only fixture reproduced this before the fix and passed afterward. Vue still delivers the callbacks through its component event machinery, with the same names and payloads. Foldkit now exposes `createFoldkitInteractionHandlers(runtime.ports, handlers)`. The handler names match Vanilla and Vue: onNodeClick, onNodeMouseEnter, onNodeMouseMove, onNodeMouseLeave, and onEdgeClick. The client's set method replaces handlers. dispose unsubscribes and clears their pointer admission. One client owns these callbacks per Runtime.

Foldkit keeps callback functions outside its Model and messages. A typed HostAction carries only nodePointerHandlers and edgeClickHandler Booleans through the existing application/reducer path. The callback client decodes serialized InteractionEvent records, invokes matching handlers, and uses existing Effect span names for presence changes and failures. It adds no normal pointer-move logs. Direct raw event-port subscriptions continue to observe admitted input without enabling disabled wrappers.

All hosts derive node pointer events from effective draggable/selectable flags and callback presence. Active nodes compute all, disabled nodes compute none. Edges compute visibleStroke when selectable or when an edge-click handler is present, and otherwise none. Hit paths inherit the wrapper policy. Disabled handles compute none and connectable handles opt into pointer input. User node style precedence is preserved. The draggable/selectable/no-pan classes follow the compared policy; the upstream middle-button exception is retained ahead of no-pan filtering.

The two obsolete Foldkit conditional-callback unmapped entries are removed from the ledger. The public API and correspondence docs describe the callback client. This introduces no new intentional difference.

## Changed tests

No upstream title, assertion, command, coordinate, delay, or release position was changed. The shared helper's temporary baseline attachments were restored before acceptance.

The added native interaction-policy contract checks ordinary pane pan through a disabled node, dynamic callback hit testing and delivery, callback removal, and a stationary viewport during disabled Shift selection. The new Vue-specific fixture changes only node and edge callback presence while keeping graph props stable. Its node assertion failed with received none before the declared-prop fix; the original callback-only check then passed. The final fixture also verifies the edge wrapper. No existing Flow expectation or snapshot has been changed.

## Results

Browser acceptance and the required focused verifier are pending. Unit baseline after implementation passed 97 files and 2,514 tests. Package builds, workspace typechecking, lint, documentation, and trace checks passed before browser acceptance.

## Conformity and deviations

Acceptance is pending for the scoped unchanged Chromium port. Existing non-interactive edge labels, Vanilla shared-SVG stacking, Foldkit hidden toolbars, and marker IDs retain their documented intentional differences. Live React comparison, other engines, physical devices, full-profile integration/release acceptance, and collector-side OTLP delivery remain unverified.
