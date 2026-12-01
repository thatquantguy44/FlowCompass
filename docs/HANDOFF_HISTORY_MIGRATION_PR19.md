# Handoff-history migration: PR #19

## Status

Accepted as a narrow validation migration for published history. This record
does not rewrite Git history, change any prior handoff prose, or waive the
checkpoint policy for future commits.

## Trigger

Published merge commit `636701e5f92f890816c563e001fb02461a056e95` (PR #19)
changed the existing `2026-11-30T11:33:24Z` Counterparty-outage checkpoint
instead of preserving it verbatim and prepending the Cost-of-resilience
checkpoint. The validator correctly rejects that historic rewrite. A later
checkpoint or revert cannot repair it because full history validation inspects
the original merge.

## Approved fingerprint

The exception in `scripts/handoff/git.mjs` accepts only this immutable object:

| Field | Required value |
| --- | --- |
| Commit | `636701e5f92f890816c563e001fb02461a056e95` |
| First parent | `97b4b6cd670b637edc9d6051ffa219a0b3c9d16d` |
| Second parent | `6c74ea4c6608fe36fed908022ecd22aafed36e70` |
| Handoff path | `docs/handoff.md` |
| Handoff Git blob | `7d500ad0c121b4dd15443dc5093de9986a43f260` |
| Handoff SHA-256 | `31bba4849065de8a1e812bd81e99812be525f922bcb1630e4a16461be1cadd44` |

Every identifier, parent order, path, blob, and SHA-256 value must match. A
different commit, altered handoff, or changed parent remains invalid. The
ordinary append-only handoff rules continue to apply to every other commit.

## Scope and verification

This migration permits the historic merge to be counted as one audited legacy
migration only after its handoff document passes structural validation. It does
not classify it as a normal checkpoint or merge transport.

Run:

```bash
npm run test:handoff
npm run handoff:history
```

The history command must report one migration. CI must use a full Git history;
a shallow checkout remains a hard failure.

## Recovery publication

The broken pre-push check prevents a new remote recovery branch from reaching
the migration-aware validator. Publish this recovery branch once with the
explicitly authorized `git push --no-verify`, then rely on CI to validate the
new policy. All later pushes use the normal pre-push hook.
