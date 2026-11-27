# PR #8 post-merge SXU promotion scope

This is a FlowCompass-side dependency audit for the fictional demo and offline
preflight work merged by [PR #8](https://github.com/thatquantguy44/FlowCompass/pull/8)
into `main` at `4fe4cafd434a20c29fc4feb5dc9360a15684bd03` (parent
`7437f862fd445ead85ff373e7632f2ef2bb85c64`). It identifies a candidate
transfer boundary; it does not change the port manifest, copy a file into
QuantMeridian, update its promotion pin, record owner UAT acceptance for the
new behavior, or approve production use. Recheck this inventory against the
exact source revision selected for any later transfer. This branch's daily
funding and replay work will have its own dependencies.

## Manifest intersection at the merge

The [171-file manifest](../scripts/sxu-port-manifest.json) has unchanged
membership. Of the 26 paths added or edited between the parent and PR #8 merge,
only these three are in it:

| Existing portable path | PR #8 merge blob | New direct runtime import |
| --- | --- | --- |
| `src/app/sources-uses/WorkspaceAnalysis.tsx` | `57bf4f331f904b88a3a3915f630dfad906d72622` | `sourcesUsesCostDemoContext.ts`, `sourcesUsesDemoEvidence.ts` |
| `src/app/sources-uses/WorkspaceIntraday.tsx` | `1d7d7bbb96563d0f42cbc8f974984acff271f277` | `sourcesUsesDemoEvidence.ts` |
| `src/app/sources-uses/WorkspaceResilience.tsx` | `2717f3db89de45a3749c17bbba2ace608ce2f26d` | `sourcesUsesDemoEvidence.ts` |

Those direct imports are **outside** the current manifest. Their PR #8-added
transitive runtime closure is:

| Added path outside manifest | Needed by | Further added runtime dependency |
| --- | --- | --- |
| `src/lib/sourcesUsesCostDemoContext.ts` | Cost/current-plan example in `WorkspaceAnalysis.tsx` | `sourcesUsesDemoPacks.ts`, `sourcesUsesDemoExpectations.json` |
| `src/lib/sourcesUsesDemoEvidence.ts` | Repo and margin examples in the three portable panels | `sourcesUsesDemoPacks.ts`, `sourcesUsesDemoExpectations.json` |
| `src/lib/sourcesUsesDemoPacks.ts` | Both helpers and the local demo gallery | None beyond existing SXU modules |
| `src/lib/sourcesUsesDemoExpectations.json` | Hash-bound demo identity checks | None |

The current `port:sxu --direction export` helper copies **only** manifest
paths. Transferring the three changed panels alone would leave unresolved
imports. A later promotion must review and include this closure in an updated
portable scope, or adapt the panels so they no longer depend on it. Do not
interpret a three-file dry-run as a complete, buildable feature transfer.

## FlowCompass-specific UI and supporting evidence

The merge also changed `src/app/sources-uses/page.tsx` and added
`WorkspaceDemoGallery.tsx` and `WorkspaceDataPreflight.tsx`, all outside the
manifest. The page owns local copy loading, browser storage, SIM visibility,
lineage display and entry points; QuantMeridian owns its terminal shell,
authentication, storage and provider access. A terminal integration needs an
explicit UX, permission, storage and rollback review instead of copying this
standalone page wholesale.

The preflight UI imports `src/lib/sourcesUsesDataPreflight.ts`, which imports
`contracts/sources_uses/source-map-v1.schema.json` and uses Ajv. All three are
outside the manifest. The schema and the two fictional source-map fixtures
would need an explicit contract and dependency review if that workflow is
selected for terminal integration. The pinned demo evidence/cost expectation
JSON files, focused unit tests and two browser specs are also outside the
manifest; they are verification assets, not proof that the terminal currently
runs the feature. The separate demo gallery uses `sourcesUsesDemoPacks.ts`.

## Additional closure on the daily-evidence and replay branch

Branch `codex/sxu-daily-evidence-replay` starts at the PR #8 merge and adds a
further candidate increment. Of its changed paths, only
`src/app/sources-uses/WorkspaceAnalysis.tsx` is currently in the 171-file
manifest. Its new direct imports are `src/lib/sourcesUsesDailyFundingEvidence.ts`
and `src/lib/sourcesUsesCaseBundle.ts`, both outside the manifest. The daily
helper depends on the PR #8 `sourcesUsesDemoEvidence.ts` helper, which in turn
uses the versioned demo catalog and pinned solve expectations. The bundle
helper depends on the PR #8 source-map mapper and schema, and on the demo
catalog and expectations for the fictional USD-million unit declaration.
`sourcesUsesDailyFundingExpectations.json` and the new tests are verification
assets outside the manifest.

The replay entry point changes the standalone `page.tsx` and
`WorkspaceDataPreflight.tsx` and adds `WorkspaceCaseReplay.tsx`; all remain
outside the manifest. A future transfer must choose whether these UI paths
become terminal adaptations or a reviewed portable boundary change. The exact
increment and its dependency closure must be recalculated at the eventual
candidate commit; this branch note is not a promotion pin or a terminal pass.

## Review path for a future transfer

1. **Choose and pin the exact increment.** Decide whether the candidate is
   just portable analysis panels and helpers, the gallery, the preflight
   workflow, or all of them. Pin the FlowCompass commit and enumerate every
   source, contract, fixture and test path. The PR #8 merge hash above is an
   audit reference, not a standing promotion pin for later edits.
2. **Close the build boundary.** Review new runtime imports, Ajv availability,
   route and component adapters, versioned contract compatibility, source-map
   unit semantics, SIM isolation, and source-lineage handling in a full local
   QuantMeridian checkout. Expand the manifest only through a reviewed
   boundary change. Preview with `npm run port:sxu -- --direction export
   --target /path/to/QuantMeridian`; inspect missing or diverged target files
   before any apply. The helper refuses an overwrite outside its pinned
   baseline and never handles terminal-only files.
3. **Verify both runtimes.** Run FlowCompass's typecheck, build, relevant unit
   and real-service browser cases at the pinned source revision; run the
   applicable dual-runtime parity check for unchanged model behavior. In
   QuantMeridian, test the adapted entry points, SIM-off/reload, imported unit
   and provenance rejection, verified solves, missing-evidence withholding,
   and terminal-only storage/authorization behavior. Record exact revisions
   and results rather than carrying forward PR #8's standalone results.
4. **Repin and run the terminal gate.** The current
   [QuantMeridian promotion gate](https://github.com/thatquantguy44/QuantMeridian/blob/main/docs/specs/spec012/PROMOTION_GATE.md)
   is pinned to the earlier accepted FlowCompass code revision
   `1bd569cfaa77d2996c91c4b958ccf1ec85100ff4` and its 171 blobs. A new
   increment requires a reviewed pin, manifest/fixture and terminal-adapter
   change. Its static receipt alone is not a runtime pass; run the full local
   gate and applicable repository checks after integration. Record failures
   and unavailable checks explicitly.
5. **Keep a rollback route.** Preserve the earlier accepted pin and terminal
   state. Identify the exact QuantMeridian integration commits and the
   restoration steps for portable files, shell adapters and pin metadata;
   verify the restored workflow. Record that route and the gate receipt in
   the QuantMeridian review. Promotion and deployment remain separate
   decisions.

No QuantMeridian checkout was present in this workspace during this audit.
Target divergence, terminal build, full gate, hosted CI, production data and
runtime parity for the PR #8 behavior were not checked here.
