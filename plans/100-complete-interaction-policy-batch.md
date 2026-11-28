# Plan100 interaction policy batch

Status: implementation starting in isolated branch codex/100-interaction-policy. No acceptance receipt yet.

## Goal

Complete nodesConnectable, selectNodesOnDrag and panOnDrag mouse-button arrays across Vanilla, Vue and Foldkit with working public API examples.

## Elected design

Shared core schema-derived mouse option and pure policy helpers. Existing host lifecycle, capture, callback continuation and publication owners remain. Defaults connect true everywhere, select true in Vanilla and false in Vue/Foldkit, pan true in Vanilla/Vue and false in Foldkit.

Connection browser policy uses node.connectable ?? nodesConnectable. Reconnection anchor initiation retains inherited restrictions; replacement handle uses effective policy. Structural/programmatic core connections remain independent. Foldkit uses current reduction model, never delivery-time veto of a detached proposal.

Select at actual drag activation through additive selection-set. Preserve existing Vue unchanged-membership proposals, selected edges and admitted drag groups. Decouple Vanilla pane rectangles. Foldkit semantic selection remains before appended lifecycle, Vanilla/Vue selection after Start and continuation checks.

Pan arrays accept integer buttons0..4, empty arrays disable mouse pan, duplicates remain allowed. Pane classification precedes admission, rectangles primary only. Foldkit public optional GestureDown button preserves omitted-zero callers. Pane context suppression survives release without changing node/edge callbacks or adding state.

## Ordered delivery

1. Shared schema and connection eligibility across initiation, discovery, preview and current completion paths.
2. Activation selection and whole-document controlled proposal/adoption/refusal.
3. Mouse pan arrays, configuration boundaries, pane input and context-menu routing.

One source writer in one isolated worktree. Root owns acceptance, metadata, local integration and cleanup. Broad project completion remains open.

## Evidence boundary

Run only changed-behavior checks plus necessary scoped quality, package builds and typechecking. Three compact interaction-policy.e2e.ts files replace saved browser scope. After stable implementation one affected-feature pass, then targeted closure only. Broad verifier, full suite, reference runtime, packed consumer, performance and external publication remain deferred by user. Do not claim focused/full verifier acceptance.

Separate native browser mouse/keyboard/rendered evidence from synthetic auxiliary buttons, reducer tests, resource stub capture and publication barriers. Vue split-model selection adoption, touch/pinch and native buttons3/4 remain outside acceptance.

## Design record

Grounding, three frozen candidate packages, selected design, single Pi GPT6 Astra high judgment and root qualifications are under /Users/richardmcandrews/.codex/recovery/flow-parity-20261011/next-policy-*. Root selected candidate A with B post-release menu routing and source-qualified corrections. No additional cold design reviews are planned.

## Conformity and deviations

Conforming by pinned-source inspection only are node override and mouse-button membership/pane suppression. Intentional differences preserve host defaults, additive membership, admitted groups and host-native callback/publication ordering. The compact feature cases are their test boundary. Implementation acceptance and mounted reference parity are unverified.
