# FlowCompass master handoff

This is the canonical current project handoff. [SPEC.md](SPEC.md) owns
requirements and contracts; [PLAN.md](PLAN.md), [ROADMAP.md](ROADMAP.md), and
local notes defer to the ordering below. The machine-owned block records
checkpoint context and does not replace human review.

## Current state

- **Project status:** FlowCompass's standalone SXU port remains in a private draft PR; canonical checkpoint enforcement, pinned parity checks, and CI are implemented on this review branch, pending acceptance.
- **Work performed:** Added Git and filesystem handoff checkpoints, hook and CI enforcement, contributor guidance, a pinned SXU parity runner, and documentation checks.
- **Stopping point:** Local checks are complete; the draft PR is unmerged, and QuantMeridian sync-back and ownership transfer have not occurred.
- **Highest priority:** Review parity and broader UAT evidence
- **Next pickup:** Verify the pinned fixture against a local QuantMeridian checkout when available, complete keyboard and mobile UAT, and record acceptance or defects.
- **Verification:** Local typecheck, build, 432 TypeScript tests, 251 Python tests, 3 browser tests, pinned parity, 13 Git policy tests, 11 filesystem policy tests, and 16 Markdown link/anchor checks passed; PostgreSQL integration tests and dual-checkout parity were unavailable. Remote CI remains to be observed.

## Next up

1. **Review parity and broader UAT evidence** — Compare the pinned baseline with an available QuantMeridian checkout, review numerical tolerances and failure behavior, and complete keyboard and mobile UAT before recording a decision.
2. **Promote an accepted FlowCompass revision into QuantMeridian** — Review files outside the local port manifest, pin an exact revision, run terminal contract and rollback checks, and record the integration result.
3. **Decide ongoing SXU ownership and release procedure** — Record which repository owns model, UI, contracts, fixtures, and terminal integration after the first accepted sync-back.

## Checkpoints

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
  "prior_head": "72ee5585f5bdbfba58c21b899f6b8255d188be16",
  "recent_commits": [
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
    },
    {
      "sha": "58f6ae44e0fb11f9aaf168c5c53c6aa61f23ec95",
      "subject": "docs: add SXU extraction and UAT plan"
    }
  ],
  "changed_paths": [
    ".github/pull_request_template.md",
    ".github/workflows/quality.yml",
    ".gitignore",
    "AGENTS.md",
    "CONTRIBUTING.md",
    "README.md",
    "docs/EXTRACTION.md",
    "docs/HANDOFF_WORKFLOW.md",
    "docs/PLAN.md",
    "docs/ROADMAP.md",
    "package.json",
    "scripts/check-docs.mjs",
    "scripts/handoff.mjs",
    "scripts/handoff/common.mjs",
    "scripts/handoff/fs-config.json",
    "scripts/handoff/fs.mjs",
    "scripts/handoff/git.mjs",
    "scripts/hooks/pre-commit",
    "scripts/hooks/pre-push",
    "scripts/test-python.mjs",
    "scripts/verify-sxu-parity.py",
    "tests/handoff-fs.test.mjs",
    "tests/handoff-git.test.mjs"
  ],
  "project_digest": "sha256:d3fba1dc71e48e449bcc8189622c536d80112c0faa7be2c90292386e12476937",
  "reviewed_digest": "4b7f72ee837f37b11afbd465c9c6024eca43de5241617eba9e9fca4b2a3a26e8"
}
<!-- handoff:generated:end -->
