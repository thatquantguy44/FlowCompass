# FlowCompass master handoff

This is the canonical current project handoff. [SPEC.md](SPEC.md) owns
requirements and contracts; [PLAN.md](PLAN.md), [ROADMAP.md](ROADMAP.md), and
local notes defer to the ordering below. The machine-owned block records
checkpoint context and does not replace human review.

## Current state

- **Project status:** PR 1 merged the standalone SXU port and checkpoint workflow into `main` at `ec96b84bafc13819d9617374b89dcec041df33f3`. This review branch adds direct parity against the pinned QuantMeridian source; remote CI remains blocked before execution.
- **Work performed:** Corrected the merged-PR status, retried both required Actions jobs, added a pinned dual-runtime parity command and temporary-Git regression tests, and recorded the local comparison method and evidence.
- **Stopping point:** The two source trees matched on the recorded fictional cases locally. GitHub Actions still cannot start; keyboard and mobile UAT, owner acceptance, QuantMeridian sync-back, and ownership transfer remain open.
- **Highest priority:** Restore GitHub Actions execution
- **Next pickup:** Resolve the GitHub account payment or Actions spending-limit block, then rerun `handoff-history` and `project-checks` for this review branch and inspect both results.
- **Verification:** This checkpoint: local typecheck, build, 432 TypeScript tests, 255 Python tests, 3 browser tests, 24 checkpoint-policy tests, pinned fixture parity, direct dual-runtime parity, and 17 Markdown link/anchor checks passed. The Actions rerun of run `45058432313` failed both jobs before steps with the same payment/spending-limit annotation; remote CI has not run. The dual comparison used shared local Python dependencies; PostgreSQL tests, keyboard/mobile UAT, and owner acceptance were not completed.

## Next up

1. **Restore GitHub Actions execution** — Resolve the account payment or spending-limit block and rerun both required workflow jobs on this review branch.
2. **Review parity and broader UAT evidence** — Review the recorded direct comparison, complete keyboard and mobile UAT, log defects, and record owner acceptance or required changes.
3. **Promote an accepted FlowCompass revision into QuantMeridian** — Review files outside the local port manifest, pin an exact revision, run terminal contract and rollback checks, and record the integration result.
4. **Decide ongoing SXU ownership and release procedure** — Record which repository owns model, UI, contracts, fixtures, and terminal integration after the first accepted sync-back.

## Checkpoints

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
  "prior_head": "ec96b84bafc13819d9617374b89dcec041df33f3",
  "recent_commits": [
    {
      "sha": "ec96b84bafc13819d9617374b89dcec041df33f3",
      "subject": "Merge pull request #1 from thatquantguy44/feat/sxu-standalone-port"
    },
    {
      "sha": "7f364a589c0c00a6b47a4c08e0b9684519fbfac6",
      "subject": "docs: record GitHub Actions scheduling blocker"
    },
    {
      "sha": "0e855c6b80fd3b26d34530e78c0c14d33c31499e",
      "subject": "feat: enforce canonical handoff and pinned SXU parity"
    },
    {
      "sha": "72ee5585f5bdbfba58c21b899f6b8255d188be16",
      "subject": "test: add portable SXU browser UAT and local port checks"
    },
    {
      "sha": "e94d9f077afb4107dad57d5a175d2888b00fbaed",
      "subject": "feat: port standalone SXU workbench and engine for UAT"
    }
  ],
  "changed_paths": [
    "README.md",
    "docs/HANDOFF_WORKFLOW.md",
    "docs/PARITY_EVIDENCE.md",
    "docs/UAT.md",
    "package.json",
    "scripts/sxu-parity-runtime.py",
    "scripts/sxu_parity_common.py",
    "scripts/test-python.mjs",
    "scripts/verify-sxu-dual-runtime.py",
    "scripts/verify-sxu-parity.py",
    "services/sources_uses_api/tests/test_dual_runtime_parity.py"
  ],
  "project_digest": "sha256:a7733599f701bd3f674464f8aba7539e3e785009ac79c6b03f6fdac8896d0287",
  "reviewed_digest": "fe820baca32be12215cdd68183ddfd1ed6876101ead0893bf803ea8fae4ec27d"
}
<!-- handoff:generated:end -->
