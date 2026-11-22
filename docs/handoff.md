# FlowCompass master handoff

This is the canonical current project handoff. [SPEC.md](SPEC.md) owns
requirements and contracts; [PLAN.md](PLAN.md), [ROADMAP.md](ROADMAP.md), and
local notes defer to the ordering below. The machine-owned block records
checkpoint context and does not replace human review.

## Current state

- **Project status:** FlowCompass PR #4 merged into `main` at `933cd1598cc3ae7ac89ae3a88d9ff299cbbbf36b`; QuantMeridian PRs #238 and #239 merged at `ff82b103a29390cf0afa91e04c098d579b499c3b` and `0afb4c12b15fa2d9a7016185d84eb27c658bec10`. The owner accepted FlowCompass as source for the portable SXU model, service, UI, contracts, fictional fixtures and manifest, and QuantMeridian as terminal integrator. Production use remains unapproved.
- **Work performed:** Reconciled the merged first sync-back and promotion gate, recorded the owner's recurring repository responsibility split and no-paid-Actions decision, and updated current specification, plan, roadmap, contributor and review guidance.
- **Stopping point:** The ownership map and reviewed local promotion path are documented. No later model candidate or production release is approved. GitHub Actions jobs did not start under the billing block, and the owner does not want to pay for them; QuantMeridian's Vercel preview failures remain separate.
- **Highest priority:** Scope next portable SXU model candidate
- **Next pickup:** Choose one bounded portable SXU change from the open model backlog, define its versioned contract, fictional cases and UAT plan in FlowCompass, and keep the current accepted code revision as the baseline until that new candidate is reviewed.
- **Verification:** This documentation change passed `npm run docs:check` for 18 Markdown files, `git diff --check`, and `npm run handoff:check` on the staged snapshot; the pre-change reachable history passed `npm run handoff:history` (17 commits). Outgoing history including this checkpoint is checked on push and reported in the PR. No runtime tests were rerun. Carried forward: the accepted FlowCompass revision `40abc1ebc290bc3c87ba1985c696d746918466b5` had 255 Python, 432 TypeScript and 14 browser UAT tests pass; QuantMeridian promotion gate passed locally at `e40ef5146ad903a4315092db09152d3fadec0349`. Billing-blocked Actions jobs never ran and are not CI passes. Physical phones, screen readers, PostgreSQL integration and production deployment were not verified here.

## Next up

1. **Scope next portable SXU model candidate** — Select a bounded model change, document its economic rule and versioned contract, and prepare independent fictional oracles and UAT before changing the accepted baseline.
2. **Measure integrated SXU performance baseline** — In QuantMeridian, extend spec032 PERF-01a to the verified-result workflows and review fixed recipes, two profiles and traces before optimization.
3. **Review deployment and release evidence** — Diagnose the separate QuantMeridian Vercel failures if deployment is needed; keep production approval separate from local parity, promotion and the no-paid-Actions decision.

## Checkpoints

### 2026-11-22T23:55:49Z — Accept recurring SXU source ownership and local review path

- **Project status:** FlowCompass PR #4 merged into `main` at `933cd1598cc3ae7ac89ae3a88d9ff299cbbbf36b`; QuantMeridian PRs #238 and #239 merged at `ff82b103a29390cf0afa91e04c098d579b499c3b` and `0afb4c12b15fa2d9a7016185d84eb27c658bec10`. The owner accepted FlowCompass as source for the portable SXU model, service, UI, contracts, fictional fixtures and manifest, and QuantMeridian as terminal integrator. Production use remains unapproved.
- **Work performed:** Reconciled the merged first sync-back and promotion gate, recorded the owner's recurring repository responsibility split and no-paid-Actions decision, and updated current specification, plan, roadmap, contributor and review guidance.
- **Stopping point:** The ownership map and reviewed local promotion path are documented. No later model candidate or production release is approved. GitHub Actions jobs did not start under the billing block, and the owner does not want to pay for them; QuantMeridian's Vercel preview failures remain separate.
- **Highest priority:** Scope next portable SXU model candidate
- **Next pickup:** Choose one bounded portable SXU change from the open model backlog, define its versioned contract, fictional cases and UAT plan in FlowCompass, and keep the current accepted code revision as the baseline until that new candidate is reviewed.
- **Verification:** This documentation change passed `npm run docs:check` for 18 Markdown files, `git diff --check`, and `npm run handoff:check` on the staged snapshot; the pre-change reachable history passed `npm run handoff:history` (17 commits). Outgoing history including this checkpoint is checked on push and reported in the PR. No runtime tests were rerun. Carried forward: the accepted FlowCompass revision `40abc1ebc290bc3c87ba1985c696d746918466b5` had 255 Python, 432 TypeScript and 14 browser UAT tests pass; QuantMeridian promotion gate passed locally at `e40ef5146ad903a4315092db09152d3fadec0349`. Billing-blocked Actions jobs never ran and are not CI passes. Physical phones, screen readers, PostgreSQL integration and production deployment were not verified here.

### 2026-11-22T21:18:11Z — Record owner FC-001 parity and UAT acceptance

- **Project status:** PRs 2 and 3 merged into `main`, ending at `47d773a8c5ab5c0ffd9a68fdfd21140cd11e5dd4`. The owner accepted the FC-001 extraction boundary, fictional-case parity, and keyboard/mobile browser UAT for FlowCompass code revision `40abc1ebc290bc3c87ba1985c696d746918466b5`, with documented limits. Remote CI, QuantMeridian sync-back, and ownership transfer remain open.
- **Work performed:** Recorded the owner's explicit revision-pinned acceptance in the UAT decision record, reconciled the merged PR status, and clarified the review gate in the specification, plan, and README.
- **Stopping point:** The FC-001 parity and browser UAT review gate is accepted for the pinned code revision. GitHub Actions still has not run its jobs; no QuantMeridian integration, production approval, or ownership transfer has occurred.
- **Highest priority:** Restore GitHub Actions execution
- **Next pickup:** Resolve the GitHub account payment or Actions spending-limit block, rerun `handoff-history` and `project-checks` for the merged `main` and this acceptance change, and inspect both results before preparing a reviewed QuantMeridian sync-back.
- **Verification:** This documentation checkpoint passed local Markdown link/anchor and staged handoff checks. Carried forward from earlier checkpoints: direct dual-runtime and fixture parity, 255 Python tests, 432 TypeScript tests, 14 Chromium browser UAT tests, typecheck, build, and 24 handoff-policy tests passed. Runtime tests were not rerun for this decision record. `main` push run `45068433388` failed both jobs before steps because of the account payment or spending-limit block; remote CI has not run. Physical phones, screen readers, and PostgreSQL integration tests were not exercised.

### 2026-11-22T20:18:53Z — Pin UAT evidence for owner review

- **Project status:** Draft PR 2 contains direct parity, and FlowCompass candidate `40abc1ebc290bc3c87ba1985c696d746918466b5` has completed local keyboard and mobile UAT. Its revision-pinned review record awaits an owner decision; remote CI and QuantMeridian sync-back remain open.
- **Work performed:** Reran direct and fixture parity, Python and TypeScript tests against the committed UAT candidate, pinned the exact FlowCompass and QuantMeridian revisions in the evidence, and prepared an owner decision record with limits stated.
- **Stopping point:** All listed local checks pass and eight UAT findings are resolved on the candidate revision. No owner acceptance or change request has been received; GitHub Actions remains blocked and QuantMeridian sync-back has not occurred.
- **Highest priority:** Record owner parity and UAT decision
- **Next pickup:** Have the repository owner review `docs/UAT_DECISION.md` for candidate `40abc1ebc290bc3c87ba1985c696d746918466b5`, then record the explicit acceptance or change request in a new checkpoint.
- **Verification:** On the committed candidate, direct dual-runtime parity, pinned fixture parity, 255 Python tests, and 432 TypeScript tests passed; 18 Markdown link/anchor checks and full reachable handoff history (12 commits) passed. Carried forward from the candidate checkpoint: 14 Chromium browser tests, typecheck, build, and 24 checkpoint-policy tests passed. Physical phones, screen readers, and PostgreSQL integration tests were not exercised. Remote CI remains blocked by the previously observed account payment or spending-limit issue.

### 2026-11-22T20:14:53Z — Complete keyboard and mobile UAT candidate

- **Project status:** PR 1 is merged; draft PR 2 contains direct parity against pinned QuantMeridian source. This branch has keyboard and mobile UAT fixes with a passing local browser suite; owner acceptance, remote CI, and QuantMeridian sync-back remain open.
- **Work performed:** Ran keyboard, viewport, and emulated-touch UAT; repaired guide focus handling, keyboard selection and focus cues, mobile header and import guidance, and horizontal chart/table access; added browser checks and a resolved defect record.
- **Stopping point:** The UAT code and tests are ready for a checkpoint. The exact committed candidate revision still needs to be added to the review record before the owner makes a parity and UAT decision.
- **Highest priority:** Record owner parity and UAT decision
- **Next pickup:** Commit the UAT candidate, rerun direct parity against its exact revision, record that revision and UAT evidence, then request the owner's acceptance or change decision.
- **Verification:** This checkpoint: 14 Chromium browser tests passed across keyboard, 320×568 and 390×844 phones, 768×1024 tablet, 1440×900 desktop, and phone touch emulation; typecheck, build, 432 TypeScript tests, 24 checkpoint-policy tests, and 17 Markdown link/anchor checks passed. Python 255 and dual parity were carried forward from the prior checkpoint and will be rerun against the committed candidate. Physical phones and screen readers were not tested. Remote CI remains blocked by the previously observed account payment or spending-limit issue.

### 2026-11-22T19:34:36Z — Reconcile merged port and compare pinned runtimes

- **Project status:** PR 1 merged the standalone SXU port and checkpoint workflow into `main` at `ec96b84bafc13819d9617374b89dcec041df33f3`. This review branch adds direct parity against the pinned QuantMeridian source; remote CI remains blocked before execution.
- **Work performed:** Corrected the merged-PR status, retried both required Actions jobs, added a pinned dual-runtime parity command and temporary-Git regression tests, and recorded the local comparison method and evidence.
- **Stopping point:** The two source trees matched on the recorded fictional cases locally. GitHub Actions still cannot start; keyboard and mobile UAT, owner acceptance, QuantMeridian sync-back, and ownership transfer remain open.
- **Highest priority:** Restore GitHub Actions execution
- **Next pickup:** Resolve the GitHub account payment or Actions spending-limit block, then rerun `handoff-history` and `project-checks` for this review branch and inspect both results.
- **Verification:** This checkpoint: local typecheck, build, 432 TypeScript tests, 255 Python tests, 3 browser tests, 24 checkpoint-policy tests, pinned fixture parity, direct dual-runtime parity, and 17 Markdown link/anchor checks passed. The Actions rerun of run `45058432313` failed both jobs before steps with the same payment/spending-limit annotation; remote CI has not run. The dual comparison used shared local Python dependencies; PostgreSQL tests, keyboard/mobile UAT, and owner acceptance were not completed.

### 2026-11-22T19:00:57Z — Record GitHub Actions scheduling blocker

- **Project status:** The private draft PR contains the standalone SXU port and checkpoint workflow; local checks passed, but GitHub Actions jobs did not start because of an account payment or spending-limit block.
- **Work performed:** Pushed the checkpoint, parity, and CI implementation, then inspected the push and PR job annotations to identify the CI scheduling failure.
- **Stopping point:** Commit `0e855c6b80fd3b26d34530e78c0c14d33c31499e` is on draft PR 1; CI has not executed, and QuantMeridian sync-back and ownership transfer have not occurred.
- **Highest priority:** Restore GitHub Actions execution
- **Next pickup:** Review the GitHub account's Billing & plans payment and Actions spending limit, then rerun the PR jobs and inspect their results.
- **Verification:** Carried forward: local typecheck, build, 432 TypeScript tests, 251 Python tests, 3 browser tests, pinned parity, and 24 checkpoint-policy tests passed. This checkpoint: 16 Markdown link/anchor checks passed; four GitHub push/PR jobs failed before steps with the same billing/spending-limit annotation; remote CI did not run.

### 2026-11-22T18:53:30Z — Add canonical checkpoints, pinned parity, and CI

- **Project status:** FlowCompass's standalone SXU port remains in a private draft PR; canonical checkpoint enforcement, pinned parity checks, and CI are implemented on this review branch, pending acceptance.
- **Work performed:** Added Git and filesystem handoff checkpoints, hook and CI enforcement, contributor guidance, a pinned SXU parity runner, and documentation checks.
- **Stopping point:** Local checks are complete; the draft PR is unmerged, and QuantMeridian sync-back and ownership transfer have not occurred.
- **Highest priority:** Review parity and broader UAT evidence
- **Next pickup:** Verify the pinned fixture against a local QuantMeridian checkout when available, complete keyboard and mobile UAT, and record acceptance or defects.
- **Verification:** Local typecheck, build, 432 TypeScript tests, 251 Python tests, 3 browser tests, pinned parity, 13 Git policy tests, 11 filesystem policy tests, and 16 Markdown link/anchor checks passed; PostgreSQL integration tests and dual-checkout parity were unavailable. Remote CI remains to be observed.

<!-- handoff:generated:start -->
{
  "schema_version": "handoff-git/1",
  "mode": "git",
  "prior_head": "933cd1598cc3ae7ac89ae3a88d9ff299cbbbf36b",
  "recent_commits": [
    {
      "sha": "933cd1598cc3ae7ac89ae3a88d9ff299cbbbf36b",
      "subject": "Merge pull request #4 from thatquantguy44/docs/fc001-owner-acceptance"
    },
    {
      "sha": "79386a894455b58a2a5b56d5c457fc3509d6f5e0",
      "subject": "docs: record owner FC-001 parity and UAT acceptance"
    },
    {
      "sha": "47d773a8c5ab5c0ffd9a68fdfd21140cd11e5dd4",
      "subject": "Merge pull request #3 from thatquantguy44/feat/sxu-keyboard-mobile-uat"
    },
    {
      "sha": "914cb52458172396d946897dfff4828dfee526eb",
      "subject": "Merge pull request #2 from thatquantguy44/feat/sxu-dual-runtime-parity"
    },
    {
      "sha": "311850e24f603c0279edf95be37126325cf2a217",
      "subject": "docs: pin SXU UAT candidate for owner review"
    }
  ],
  "changed_paths": [
    ".github/pull_request_template.md",
    "CONTRIBUTING.md",
    "README.md",
    "docs/HANDOFF_WORKFLOW.md",
    "docs/PLAN.md",
    "docs/ROADMAP.md",
    "docs/SPEC.md"
  ],
  "project_digest": "sha256:84c8a38ee55e69fbec60c26ccac7295ce3ea574cbad778b1f995b21a3f5fca3b",
  "reviewed_digest": "119512433aa6ec217e989621c73f386ce6d5466cef831d65ca41c43d918c7f45"
}
<!-- handoff:generated:end -->
