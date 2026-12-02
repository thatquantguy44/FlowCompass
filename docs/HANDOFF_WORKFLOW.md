# Canonical handoff and checkpoint workflow

The [master handoff](handoff.md) is authoritative for current project status,
work performed, stopping point, ordered next priorities, verification, and the
next pickup. Read its **Current state** and newest **Checkpoints** entry before
starting work. [SPEC.md](SPEC.md) remains authoritative for requirements and
contracts. The [plan](PLAN.md), [roadmap](ROADMAP.md), and local working notes
defer to the master for current project ordering.

The master has one `## Current state`, one `## Next up`, and one
`## Checkpoints` section with newest entries first. `Next up` is ordered when
work remains active. Each checkpoint heading is
an ISO UTC timestamp and title. The current state and newest entry both state
**Project status**, **Work performed**, **Stopping point**, **Highest priority**,
**Next pickup**, and **Verification**. The highest priority is exactly the
title of item 1 in `Next up`. Unchanged priorities can be reaffirmed. If there
is no active pickup, explain why in both fields and a `No active work:` line
under `Next up`. Blank
fields, template text, duplicate required sections, and inconsistent fields
fail validation. Human contributors review these claims; the checker cannot
judge whether a priority or verification claim is substantively correct.

Older checkpoint entries are historical records. Do not edit or reorder them;
record corrections in a new entry. The block between
`<!-- handoff:generated:start -->` and `<!-- handoff:generated:end -->` is
machine-owned. Refresh commands update only that block. The project snapshot
digest excludes the handoff itself; its reviewed content has a separate digest
to avoid circular hashes.

## Mode selection

Run `npm run handoff:status` to see the selected mode. A valid Git checkout
uses **Git mode**, even when no remote or network is available. If Git is
unavailable or the directory is not a Git repository, the same tool uses
**filesystem mode**. The selected mode is recorded in generated context. A
Git conflict, shallow history, unknown remote history, stale context, or
validation failure is an error to resolve; it never triggers a quiet switch to
filesystem mode. Filesystem checkpoints do not satisfy Git commits, pushes,
or CI.

If a `.git` directory exists but the Git executable is truly unavailable,
select filesystem mode explicitly, for example
`node scripts/handoff.mjs init --mode filesystem`. A valid or broken Git
checkout cannot use this override to bypass Git enforcement. If a filesystem
baseline later appears in a Git checkout, the tool requires an explicit
migration before Git-mode checks resume.

## Git mode

Install the repository's hooks once per clone:

```bash
npm run handoff:hooks
```

For an approved private commit identity, configure repository-local
`user.name` and `user.email`, then opt into preserving them across inherited
pre-commit hooks:

```bash
git config --local handoff.preserveCommitIdentity true
```

The wrapper still executes the inherited checks and honors rejection. With
this option enabled, it restores the explicit local identity after the
inherited hook, including when that hook fails, before checkpoint validation.
The option defaults to false, is local to this checkout, and does not redact
existing commits or override explicit author/committer environment variables.
Confirm `git var GIT_AUTHOR_IDENT` and `git var GIT_COMMITTER_IDENT` before
committing. Configure the alias and noreply email in each new clone.

The installer activates the versioned pre-commit and pre-push hooks while
preserving any pre-existing local hook checks. For every nonempty project
commit, including code, tests, configuration, tooling, or documentation:

1. Stage only the project changes intended for that commit. Edit the master
   handoff's human-owned current state, ordered `Next up`, and a **new dated
   checkpoint at the top** of `Checkpoints`. State actual work, stopping point,
   priority, next pickup, verification, and limitations. Stage the handoff.
2. Generate context from the **staged Git objects**:

   ```bash
   npm run handoff:refresh
   git add docs/handoff.md
   npm run handoff:check
   ```

3. Review `git diff --cached`, then commit. The pre-commit hook repeats the
   staged check. If any staged project file changes after the refresh, rerun
   the refresh command and explicitly restage the handoff.

`handoff:refresh` does not stage files, change human prose, rewrite commits,
or fill in work summaries. It records actual prior `HEAD`, recent commits and
subjects, changed paths, a digest of staged project content, and a digest of
the reviewed handoff sections. A commit cannot contain its own SHA: the
generated `prior_head` is the preceding commit. Use Git history to identify
the enclosing checkpoint commit after it exists.

The first policy checkpoint bootstraps enforcement. Legitimate earlier commits
are not retroactively rejected. `npm run handoff:history` checks every
reachable policy-era commit, including intermediate commits that bypassed a
local hook. The pre-push hook validates all outgoing branch commits and rejects
updates that would discard published handoff history. Branch deletions and
tag-only updates are handled separately. For unknown remote or base history,
fetch the relevant refs and retry; for a shallow checkout, fetch the complete
history. A later valid checkpoint cannot repair an earlier invalid outgoing
commit: repair the branch history and rerun the check. Merge and squash
integration can transport an unchanged complete checkpoint; changes to the
project snapshot require refreshed context.

For a genuine merge whose parents independently added checkpoints, retain the
union of their entries in date order, preserving every parent's entry bytes
and relative order, then prepend exactly one new merge checkpoint. The tool
reads the actual `MERGE_HEAD` while staging and actual commit parents during
history validation; invented, altered or missing inherited entries fail.
Ordinary commits still require exactly one new entry and an unchanged history
suffix. A fast-forward publication may interleave proven parent entries while
preserving the previously published entry bytes and order.

## Filesystem mode

The configured file scope is in `scripts/handoff/fs-config.json`. It includes
project files under the checkout root and excludes generated state,
dependencies, build outputs, caches, environment files, and Git internals.
The accepted baseline and prior accepted master snapshot live in the ignored
`.handoff-state/baseline.json`. The state has a version, explicit checkpoint
identity and timestamp, relative file paths, and content hashes; it is
protected by a self-integrity digest and atomically replaced only after
successful validation.

In a directory without Git, create the first explicit accepted baseline with:

```bash
node scripts/handoff.mjs init
```

For an archive that contains a Git-mode master but no `.git` directory,
explicit `init` replaces only the machine context with filesystem context and
records earlier Git history as unverified. It does not invent Git references.

For each subsequent project change, edit the human-owned handoff fields and
prepend a new dated checkpoint, then run:

```bash
node scripts/handoff.mjs refresh-context
node scripts/handoff.mjs check
node scripts/handoff.mjs checkpoint
```

`check` is read-only. `refresh-context` updates only machine-owned context and
does not accept a new baseline. `checkpoint` requires complete, current
context and advances the accepted baseline explicitly. Added, deleted,
renamed, and modified included files are changes. A file changed after context
generation makes it stale. Enforcement occurs when these commands or their
local test/build integrations run; filesystem mode cannot intercept every
arbitrary file edit.

`npm run typecheck`, `npm run build`, `npm test`, `npm run test:python`,
`npm run test:parity`, `npm run test:parity:dual`, `npm run test:handoff`, and
`npm run test:e2e` run a mode-aware precheck:
filesystem mode requires a complete current checkpoint, while Git mode
leaves iterative work to commit, push, and CI checks.

### Moving from filesystem checkpoints to Git

The CLI blocks Git mode while `.handoff-state` exists in a valid Git checkout.
Before a deliberate migration, run filesystem `check` while that mode is
available and preserve copies of `.handoff-state/baseline.json` and the full
master handoff **outside** the checkout. Reconcile the snapshots and Git
history in a separate reviewed change. Multiple filesystem checkpoints cannot
be treated as prior Git commits or automatically accepted by Git history
validation. If starting a new Git history, bootstrap a new policy checkpoint
and label the carried filesystem evidence as unverified by Git. Preserve old
human entries verbatim; do not delete the state merely to claim a successful
Git check. A filesystem checkpoint never counts as a Git commit, push, or CI
result.

If `.handoff-state` is missing, damaged, or incompatible, stop. Restore the
last accepted state and handoff snapshot from a trusted backup or perform an
explicit, documented recovery. Do not silently reinitialize or claim that
prior history was verified. A failed checkpoint leaves the accepted baseline
untouched. No Git branch, commit, remote, or PR identity is generated in this
mode.

## CI and recovery

The GitHub workflow `FlowCompass checks` checks the actual PR head with full
history. Its `handoff-history` job runs the full policy-era history check;
for branch pushes it also compares the event's actual previous and new commit
IDs, fetching the previous commit if needed and failing when published
handoff history is discarded or the old commit cannot be obtained. Branch
deletions are skipped; tag-only updates do not run this branch workflow.
`project-checks` runs strict local documentation link/anchor validation,
typecheck, TypeScript, Python, and checkpoint tests, build, parity against the pinned
fictional fixture, and browser UAT smoke checks. The optional adjacent
QuantMeridian object check is reported as skipped when that checkout is not
available in CI. The explicit `test:parity:dual` command executes the pinned
QuantMeridian source from a local checkout; CI does not provide that private
checkout, so a fixture parity pass is not dual-runtime evidence. There is no
separate documentation site build in this repository.
Local Git hooks can be bypassed. When Actions execution is available,
administrators can require both `handoff-history` and `project-checks` for
remote merge enforcement. On 2026-11-22 the owner decided not to pay for
GitHub Actions. The observed account billing/spending-limit block has prevented
these jobs from starting; this is **unavailable CI**, not a successful check.
Until another runner is explicitly configured, perform the documented local
history, staged checkpoint, documentation and relevant project checks; list
their exact commands and limits in each PR. The owner must make any merge
decision with the missing remote execution visible. Do not disable the local
hooks, claim that local tests satisfy remote CI, or change branch protection
silently. This repository does not change branch protection automatically.

For a failed staged check, fix the reviewed fields or staging, refresh context,
restage the master, and rerun `npm run handoff:check`. For a failed history or
pre-push check, inspect the named commit/ref and repair the branch rather than
adding a new entry that masks it. For unknown remote history, fetch before
retrying; for shallow history, unshallow before retrying. Record any correction
in a new checkpoint entry while preserving previous entries verbatim.
