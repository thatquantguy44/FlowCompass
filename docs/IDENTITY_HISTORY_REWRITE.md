# Coordinated identity-history rewrite proposal

**Status:** The owner subsequently authorized execution. The refreshed,
independently reviewed candidate and full passing promotion evidence are in
the [execution record](IDENTITY_HISTORY_MIGRATION.md). The earlier rehearsal
and reviewed proposal below are retained as preparation evidence.
This proposal is subordinate to the
[master handoff](handoff.md).

## Objective and completed protection

Remove the owner's personal author/committer identity from FlowCompass Git
history, while preserving SXU behavior, checkpoint integrity and QuantMeridian
integration. Use the verified account alias `thatquantguy44` and
`110635594+thatquantguy44@users.noreply.github.com` for the replacement identity.
Do not change unrelated contributors' identities.

The audit found no owner-name references in project content or stored file/tree
objects. Local plaintext metadata and reflog identities were cleaned without
removing recovery entries. Future commits in this checkout now use the alias;
the opt-in [inherited-hook protection](HANDOFF_WORKFLOW.md#git-mode) prevents a
host-level hook from persisting its personal identity back into local config.
Other clones need the same local configuration.

## Isolated rehearsal results

The [complete receipt and commit/ref map](identity-history-rewrite-rehearsal.json)
record a disposable candidate built from frozen source commit
`4106a99a1221fb1a5f71c567f4758b09a67df76f`. Its candidate tip is
`181b18a1a15f76707c281e8d053095e466411992`; it was not published during that rehearsal.

| Check | Result |
| --- | --- |
| Personal metadata | Replaced identities in nine commit objects; 17 commit IDs changed including descendants. |
| Historical evidence | Human handoff prose preserved; machine context regenerated. All other project file blobs are unchanged at every mapped commit. |
| Full candidate history | 24 commits, 12 checkpoints and five transports passed the existing checker. |
| Candidate object scan | All 464 stored candidate objects scanned; zero personal-name matches after pruning originals only in the disposable checkout. |
| Portable SXU | All 171 portable files retain their source blobs. |
| Handoff regression suite | All 27 tests passed in the candidate. |
| Documentation and Git integrity | All 19 tracked Markdown files and `git fsck --full --no-reflogs` passed. |
| Signatures | Five signatures removed from changed commits; original signatures cannot authenticate rewritten objects. |
| Remaining gates | SXU runtime/parity suites, QuantMeridian promotion gate, publication and hosted cleanup were not run. |

The proposed accepted-source counterpart is
`1bd569cfaa77d2996c91c4b958ccf1ec85100ff4`. The
[QuantMeridian pin patch](quantmeridian-identity-repin.patch) changes only that
source revision; it is a review artifact, not an applied QuantMeridian change.
The map targets the frozen snapshot. Refresh the remote inventory and rerun
preparation to include any subsequent source commits before publication.

## Audited history scope

Nine existing commit objects contain personal author/committer metadata:

```text
0e855c6b80fd3b26d34530e78c0c14d33c31499e
7f364a589c0c00a6b47a4c08e0b9684519fbfac6
cf7ae0c3a2c97cc4ea5ba2835a3bff68fd67fde5
40abc1ebc290bc3c87ba1985c696d746918466b5
311850e24f603c0279edf95be37126325cf2a217
79386a894455b58a2a5b56d5c457fc3509d6f5e0
f366699edceea876cf24cb2b7b7cf5ecf0427a26
cfea1f4068b9eb57d9947802e654aa5b1e021b02
d758717ef1a7b49799cb39c5b19cb4d81814b7d9
```

Their descendants also need new IDs, including subsequent anonymous commits.
The following seven published branches are affected according to the local
remote-tracking snapshot inspected on 2026-11-23 UTC. Refresh and freeze the
actual remote tips before execution; these values are not a future push lease.

| Branch | Observed remote-tracking tip |
| --- | --- |
| `main` | `e6d05574a0ef68dd510e47840c97ca5f4bd38c42` |
| `codex/sxu-current-state-port` | `d758717ef1a7b49799cb39c5b19cb4d81814b7d9` |
| `docs/fc001-owner-acceptance` | `79386a894455b58a2a5b56d5c457fc3509d6f5e0` |
| `docs/sxu-recurring-ownership` | `f366699edceea876cf24cb2b7b7cf5ecf0427a26` |
| `feat/sxu-dual-runtime-parity` | `cf7ae0c3a2c97cc4ea5ba2835a3bff68fd67fde5` |
| `feat/sxu-keyboard-mobile-uat` | `311850e24f603c0279edf95be37126325cf2a217` |
| `feat/sxu-standalone-port` | `7f364a589c0c00a6b47a4c08e0b9684519fbfac6` |

The remote `HEAD` is a symbolic alias for `main`, not an eighth branch.
Inventory tags, pull-request refs, forks and other clones before claiming a
complete remote purge; the local snapshot does not prove their absence.

## Prepared execution sequence and gates

1. **Freeze and inventory.** Agree on a maintenance window, refresh all remote
   refs, preserve current unpublished work and record expected tips. Keep an
   access-controlled recovery copy outside the project. Leave the owner's
   untracked skills and prompts out of the rewrite. This preparation does not
   authorize changes to branch protection or deletion of branches.
2. **Build an isolated candidate.** In a disposable checkout, replace only the
   identified personal author/committer fields and remap affected parents in
   their original order. Preserve messages, timestamps and merge topology.
   Produce an old-to-new commit map and a changed-ref receipt. Changed commits
   cannot retain valid old signatures; report signature changes for review.
3. **Rebuild checkpoint context.** A metadata-only filter is insufficient here:
   generated handoffs contain parent/recent commit IDs. Regenerate the
   machine-owned context from each rewritten staged snapshot in dependency
   order, including merge/transport cases. Preserve older human checkpoint
   entries verbatim and record the identity migration in a new correction
   entry. Use the existing handoff tooling; do not disable hooks or weaken
   validation to accept the candidate. If the tooling cannot produce a valid
   rewrite, stop and design an explicit migration before publication.
4. **Verify equivalence.** Scan all reachable candidate objects and refs for
   personal identities, including emails and name variants. Prove every
   portable file and fictional fixture has the same blob as its original
   counterpart. Run full handoff-history and staged checks, documentation
   checks, all 27 handoff tests and the relevant SXU contract/parity checks.
   Produce the final mapping and validation receipt for owner review. The
   rehearsal above passed the history, object, documentation and handoff-test
   checks; SXU runtime/parity and QuantMeridian promotion checks remain unrun.
5. **Prepare QuantMeridian repinning.** Apply the exact dependency changes
   below in a separate QuantMeridian candidate. Validate its promotion gate
   against the rewritten FlowCompass checkout. Review both repositories'
   receipts together before approving publication.
6. **Publish only after execution approval.** Update only the reviewed branch
   refs using the frozen expected tips. Stop on any remote-tip mismatch; do
   not overwrite new work. Inspect branch protections with the owner rather
   than changing them silently. Re-read the published tips and rerun checks
   from a fresh clone before integrating the QuantMeridian repin.
7. **Complete local and hosted cleanup.** Coordinate other clones/forks so old
   history is not merged back. Remove stale local refs and identity-bearing
   unreachable objects only after successful publication and recovery review.
   A push alone cannot prove removal from GitHub caches or pull-request refs;
   evaluate the applicable host-support process and record what was actually
   removed. GitHub determines eligibility for its cleanup assistance, so no
   server-side purge is promised by this plan. See
   [GitHub's history-removal guidance](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository).

## QuantMeridian dependency changes

The inspected integration is pinned at QuantMeridian
`d19e30c10dca28f951b379dd6f3294d24c1cda45`. Recheck it during the freeze.

| Dependency | Required coordinated change |
| --- | --- |
| `docs/specs/spec012/flowcompass-promotion-pin.json` | Map `source_commit` from accepted FlowCompass revision `40abc1ebc290bc3c87ba1985c696d746918466b5` to its verified rewritten counterpart. Do not substitute an unrelated newer candidate. |
| Portable manifest and fixture pins | Recheck `manifest_blob`, `fixture_blob`, `portable_file_count` and versioned contracts. Preserve them when their exact content is unchanged. |
| Sync-back, validation and promotion records | Add the migration receipt and old-to-new source mapping. Keep historical acceptance and test results attributed to the revisions on which they actually ran; explain source equivalence separately. |
| Promotion gate | Run `npm run test:sxu-promotion` and `npm run check:sxu-promotion` in a full QuantMeridian checkout using the rewritten FlowCompass source, following its documented gate arguments/configuration. These commands were identified in the pinned source but were not run during preparation. |
| Current FlowCompass handoff/audit references | Append a correction and mapping for changed revision IDs. Preserve historical checkpoint prose and distinguish prior test evidence from new validation. |

The original QuantMeridian extraction baseline
`1c3edab6ffb16d476b7e3d5945aa9d20ec30b145` belongs to the other repository and
does not change as a consequence of rewriting FlowCompass alone.

## Owner review required before execution

The review should approve the seven-branch scope (or explicitly revise it),
replacement identity, coordinated QuantMeridian repin and maintenance window.
Review the isolated candidate's exact commit/ref map, checkpoint results,
portable-source equivalence and signature changes before any shared ref is
replaced. This document records a passing local rehearsal; it does not claim
publication of rewritten history or complete erasure from external copies.
