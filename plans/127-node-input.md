# Plan 127: Node selection and deletion (upstream follow-up)

## Problem and scope

Prove threshold-zero click selection and deletion, selected-node markup, persistent multi-selection bounds, and middle-button pan from those bounds. Retain the React-guarded case as an executed host test.

These are observed failures from the pinned upstream port, not source-similarity or live-reference parity claims. Plan 126 imported these tests without changing product behavior. This follow-up repairs the listed node-input failures. The ledger contains the host-specific observed differences and exact upstream and Flow test locations.

| Case | Upstream title | Baseline failing hosts |
| --- | --- | --- |
| UP-126-021 | selecting a node by click | vanilla, foldkit |
| UP-126-022 | selecting multiple nodes with shift drag | vanilla, vue, foldkit |
| UP-126-023 | panning from a multi-selection rectangle with the middle mouse button | vanilla, vue, foldkit |
| UP-126-028 | deleting a node and its edges | vanilla, foldkit |

## Execution

1. Read the relevant entries in `research/catalogs/upstream-test-ledger.json` and their upstream sources. Use the public `/upstream/<config-path>` host routes.
2. Reproduce each host failure with its ledger status temporarily set to `pass`, so the unchanged assertion fails normally. Record the failing browser action or exact received value. Trace browser entry, state, geometry, DOM effects, and output before changing behavior.
3. Keep graph meaning and Effect workflows in `packages/`. Keep host DOM and framework lifecycle in their existing owners. Add a focused regression only where the upstream case does not prove the identified cause.
4. Implement the bounded fix. Keep upstream titles, assertions, numbers, and thresholds unchanged. Set only proven ledger outcomes to `pass`; retain unresolved failures and their reasons.
5. Serialize every browser invocation with `scripts/with-flow-browser-lock.sh`, `OTEL_SDK_DISABLED=true`, and `--workers=1`. Run the affected complete host runners and `bun run verify` with the saved scope intact. Recheck research citations after edits to cited files.

## Acceptance

Every listed host case passes its unchanged upstream contract. All previously passing cases remain passing. Record exact per-host counts, expected failures, focused verification scope, and any remaining boundary. Commit, push, or merge only with the authority granted for that follow-up task.

## Results

Implementation stopped at the required compatibility conflict. The work remains uncommitted on `plan/127-node-input`, based on `9789ec95874948fe617d479047bd40a7d01f3abb`. All four target cases pass unchanged in each host. Their titles, inputs, assertions, thresholds, and the shared selector adapter are unchanged. The ten formerly failing host/case outcomes now have `pass` status; Vue's two existing passes remain passes. UP-126-023 executes in every host, with its React guard retained only as ledger metadata.

The root causes and changes are:

- **UP-126-021:** Vanilla activated a zero-threshold drag on pointerdown, skipped its pending-release selection branch, and suppressed the trailing click. The release now recognizes stationary client-space travel at `apps/vanilla/src/mount-flow.ts:9214` and selects at `apps/vanilla/src/mount-flow.ts:9297` while completing the existing drag lifecycle. Foldkit already selected internally, as the baseline browser probe's selected stacking and retained focus showed. Its wrapper omitted the selected class, now rendered at `packages/foldkit/src/graph.ts:7324`. Vue's existing pre-press-document click selection at `packages/vue/src/flow-canvas.ts:2778` already passed.
- **UP-126-022:** All hosts discarded their temporary marquee without a persistent selected-node bounds renderer. Vanilla retains the presentation at `apps/vanilla/src/mount-flow.ts:9710` and renders it at `apps/vanilla/src/mount-flow.ts:3901`. Vue retains it at `packages/vue/src/flow-canvas.ts:7792` and projects bounds at `packages/vue/src/flow-canvas.ts:10400`. Foldkit retains it at `packages/foldkit/src/graph.ts:4243` and derives bounds at `packages/foldkit/src/graph.ts:7559`; its missing selected class was an additional earlier assertion failure. All hosts reuse core's measured absolute `graphBounds` contract.
- **UP-126-023:** The missing bounds prevented the input gesture in every baseline. The default host pointer filters also admitted only primary-button panning. Vanilla's button policy is repaired at `apps/vanilla/src/mount-flow.ts:1098`, Vue's at `packages/vue/src/flow-canvas.ts:8285`, and Foldkit's native press routing at `packages/foldkit/src/graph.ts:6615`. The retained overlay moves with the selected graph geometry and leaves pointer input to existing host pan admission.
- **UP-126-028:** Vanilla deletion received no selected node because of UP-126-021. The same stationary-release repair restores its existing deletion path. Foldkit's upstream fixture omitted the existing keyboard-delete approval client; `apps/foldkit/src/upstream-fixture.ts:99` now connects it and disposes it with the host. The runtime already emitted the request at `packages/foldkit/src/application.ts:824`. Vue's existing click selection and deletion paths already passed.

The complete production and test paths, upstream selection timing, geometry, publication ownership, DOM output, and observability boundaries are recorded in `research/traces/node-input.md`. Existing trace citations were remapped after source edits. Imported evidence remains unchanged.

### Browser evidence

Before the repair, temporarily setting the four entries to `pass` produced **Vanilla 4 failed**, **Vue 2 failed / 2 passed**, and **Foldkit 4 failed**. Vanilla click selection lacked `selected`; deletion left the node attached. Its selection cases reached missing persistent bounds. Vue reached missing persistent bounds. Foldkit click and Shift selection lacked the class, middle pan reached missing bounds, and deletion left the node attached. The separate Foldkit probe retained focus and selected stacking, and deletion still failed after an explicit focus, which refuted a shared selection-state cause.

The unchanged complete upstream runners each pass **50 tests**, with no unexpected failures, unexpected passes, or skips. Playwright includes expected failures in that count:

| Host    | Ordinary passes | Expected failures | Total |
| ------- | --------------: | ----------------: | ----: |
| Vanilla |              36 |                14 |    50 |
| Vue     |              39 |                11 |    50 |
| Foldkit |              34 |                16 |    50 |

The expected failures include one documented intentional difference per host. No scoped case remains failing. Unrelated ledger failures remain unchanged.

| Host    | Before pass / intentional / fail | After pass / intentional / fail |
| ------- | -------------------------------- | ------------------------------- |
| Vanilla | 32 / 1 / 17                      | 36 / 1 / 13                     |
| Vue     | 37 / 1 / 12                      | 39 / 1 / 10                     |
| Foldkit | 30 / 1 / 19                      | 34 / 1 / 15                     |

Phases 127 and 128 retain all 174 not-ported cases per host. Plan numbering does not change ledger phases.

Focused regressions were added in each host's `node-input.e2e.ts` for measured bounds, an exact 100-pixel middle pan, preserved selection and dimensions, and dismissal. Vanilla's native zero-threshold down/up test passes, including selected markup, focus, and unchanged node geometry. The new shared bounds regression fails in Vanilla because it assumes exactly three selected nodes, while the gesture selects four. The unchanged upstream case asserts that the first three are selected without asserting an exact count. The added regression therefore needs correction before it can establish bounds geometry. Foldkit's added explicit-selection deletion test isolates approval-client wiring from click selection, but was not executed before the stop.

### Verification

The complete upstream runners passed as recorded above. The selected Vanilla affected suites ran **212 tests: 203 passed, 9 failed, 0 skipped**. Eight failures are existing Flow tests, which remain unchanged:

- `apps/vanilla/e2e/node-threshold.e2e.ts:98` expects only the two position changes in the mounted-Stop replacement proof. The repair adds node selection.
- Five cases at `apps/vanilla/e2e/node-threshold.e2e.ts:318` cover node threshold 0, connection thresholds 5 and 0, and reconnection thresholds 5 and 0. They require the previous selection and publication stream to survive the old stationary release. The repair selects `a`, clears the selected edge and `b`, and prevents the reconnection successor from acquiring capture.
- The real-browser stationary down/up test at `apps/vanilla/e2e/node-threshold.e2e.ts:783` expects position publication without selection publication. The repair inserts `node-selection` into that native receipt.
- `apps/vanilla/e2e/node-threshold.e2e.ts:863` explicitly expects `[false, false, false]` selection after the first threshold-zero release and suppressed click. The repair instead returns `[false, true, false]`.

The ninth failure is the new bounds regression's incorrect exact-count assumption described above. No existing test was changed. Per the task's explicit stop rule, implementation stopped rather than changing those opposing contracts. The queued Vue and Foldkit affected suites were cancelled before execution. `bun run verify` was not run after discovering the conflict, and no commit was created.

Before that stop, lint, package builds, typechecking, **97 unit files / 2,512 unit tests**, the upstream ledger check, and **2,651 citations across 75 research traces** passed. These are partial checks, not focused-profile acceptance. Full-profile acceptance was not attempted.

Commands already executed, each prefixed with `scripts/with-flow-browser-lock.sh`:

```sh
bun run playwright test apps/vanilla/e2e/upstream-playwright.e2e.ts --workers=1
bun run playwright test --config apps/vue/playwright.config.ts apps/vue/e2e/upstream-playwright.e2e.ts --workers=1
bun run playwright test --config apps/foldkit/playwright.config.ts apps/foldkit/e2e/upstream-playwright.e2e.ts --workers=1
bun run playwright test apps/vanilla/e2e/node-input.e2e.ts apps/vanilla/e2e/node-threshold.e2e.ts apps/vanilla/e2e/gesture-options.e2e.ts apps/vanilla/e2e/closing-options.e2e.ts --workers=1
```

Local receipts are `/tmp/plan127-red-{vanilla,vue,foldkit}.log`, `/tmp/plan127-upstream-{vanilla,vue,foldkit}.log`, and `/tmp/plan127-affected-vanilla.log`. The baseline Foldkit diagnosis is `/tmp/plan127-probe-foldkit.log`. No known-flake rerun applies: neither named flaky file was part of the failed invocation.

All browser commands use `scripts/with-flow-browser-lock.sh`, which sets `OTEL_SDK_DISABLED=true` and releases only its owner token. Each Playwright command uses `--workers=1`; the saved verifier supplies that flag to every host invocation. The scope adds only the three new `node-input.e2e.ts` entries to `verification.config.json`. Every existing check, browser file, and configuration value is retained.

## Conformity and deviations

Conforming within the unchanged ported contracts: selected markup after a threshold-zero click, selected-node bounds after Shift selection, middle-button panning from those bounds, and `d` deletion of a selected node and its incident edges. All four cases pass in Vanilla, Vue, and Foldkit. The additional native regressions remain partially verified as detailed above.

The proposed architecture uses Flow's core graph bounds and existing host pan admission with a non-intercepting overlay. React gives its persistent rectangle a separate drag handler. Vanilla's proposed stationary-release selection matches the upstream click outcome but conflicts with existing native and synthetic Flow lifecycle contracts. That conflict is unresolved and blocks acceptance. No new ledger outcome is classified as an intentional difference to bypass it. Precise React pointerdown selection timing and direct primary-button rectangle dragging remain outside this test boundary.

Live React comparison, other browser engines, full-profile integration/release acceptance, and Cypress phases 127 and 128 remain unverified. No collector-side OpenTelemetry delivery is claimed.
