# FlowCompass master handoff

This is the canonical current project handoff. [SPEC.md](SPEC.md) owns
requirements and contracts; [PLAN.md](PLAN.md), [ROADMAP.md](ROADMAP.md), and
local notes defer to the ordering below. The machine-owned block records
checkpoint context and does not replace human review.

## Current state

- **Project status:** The private draft PR contains the standalone SXU port and checkpoint workflow; local checks passed, but GitHub Actions jobs did not start because of an account payment or spending-limit block.
- **Work performed:** Pushed the checkpoint, parity, and CI implementation, then inspected the push and PR job annotations to identify the CI scheduling failure.
- **Stopping point:** Commit `0e855c6b80fd3b26d34530e78c0c14d33c31499e` is on draft PR 1; CI has not executed, and QuantMeridian sync-back and ownership transfer have not occurred.
- **Highest priority:** Restore GitHub Actions execution
- **Next pickup:** Review the GitHub account's Billing & plans payment and Actions spending limit, then rerun the PR jobs and inspect their results.
- **Verification:** Carried forward: local typecheck, build, 432 TypeScript tests, 251 Python tests, 3 browser tests, pinned parity, and 24 checkpoint-policy tests passed. This checkpoint: 16 Markdown link/anchor checks passed; four GitHub push/PR jobs failed before steps with the same billing/spending-limit annotation; remote CI did not run.

## Next up

1. **Restore GitHub Actions execution** — Resolve the account payment or spending-limit block and rerun both required workflow jobs on the draft PR.
2. **Review parity and broader UAT evidence** — Compare the pinned baseline with an available QuantMeridian checkout, review numerical tolerances and failure behavior, and complete keyboard and mobile UAT before recording a decision.
3. **Promote an accepted FlowCompass revision into QuantMeridian** — Review files outside the local port manifest, pin an exact revision, run terminal contract and rollback checks, and record the integration result.
4. **Decide ongoing SXU ownership and release procedure** — Record which repository owns model, UI, contracts, fixtures, and terminal integration after the first accepted sync-back.

## Checkpoints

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
  "prior_head": "4a8a3221849fc0cfd7996059efeac453cd981a2d",
  "recent_commits": [
    {
      "sha": "4a8a3221849fc0cfd7996059efeac453cd981a2d",
      "subject": "feat: enforce canonical handoff and pinned SXU parity"
    },
    {
      "sha": "72ee5585f5bdbfba58c21b899f6b8255d188be16",
      "subject": "test: add portable SXU browser UAT and local port checks"
    },
    {
      "sha": "e94d9f077afb4107dad57d5a175d2888b00fbaed",
      "subject": "feat: port standalone SXU workbench and engine for UAT"
    },
    {
      "sha": "9d6ad3acdcc2918811a002e103b0d6bd945d8a5b",
      "subject": "docs: link initial spec plan and roadmap"
    },
    {
      "sha": "d7d334a4aa2f094e160d03b536d3da2b24f20c4b",
      "subject": "docs: add FlowCompass migration roadmap"
    }
  ],
  "changed_paths": [],
  "project_digest": "sha256:d3fba1dc71e48e449bcc8189622c536d80112c0faa7be2c90292386e12476937",
  "reviewed_digest": "25dbba1f8b34e9c2c7eb40e0170416e8822d9a0a01b86715cfb470887cbc92e5"
}
<!-- handoff:generated:end -->
