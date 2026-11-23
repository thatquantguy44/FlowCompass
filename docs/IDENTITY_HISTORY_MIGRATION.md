# Identity-history migration execution

The owner authorized applying the prepared history cleanup. This record and
[machine receipt](identity-history-migration.json) supersede the preparation
status in the earlier [proposal](IDENTITY_HISTORY_REWRITE.md). All seven
writable branches have been published and verified from a fresh clone.
Local obsolete objects/reflogs were pruned; local files and stored Git
objects and the fresh branch clone scanned with zero identity matches.
The 190 untracked user files and two clean host tree snapshot refs were preserved.

The rebuilt frozen source is `342ec5ae4eccb1b57c3ba1e0489215e257c51921`;
its rewritten counterpart is `6d7c303ed75e4cc8ed4a425806544da38307a600`.
The accepted portable source maps from
`40abc1ebc290bc3c87ba1985c696d746918466b5` to
`1bd569cfaa77d2996c91c4b958ccf1ec85100ff4`.

- Exactly nine author/committer identities were replaced with the verified
  account alias and noreply email; 19 commit IDs changed including descendants.
- All original messages, timestamps, parent ordering, human handoff prose and
  non-handoff project blobs were preserved. Only generated checkpoint context
  was rebuilt; five invalidated signatures were removed.
- All 26 frozen commits passed checkpoint validation. All 171 portable files,
  fixture/manifest hashes and contract versions are unchanged.
- All 27 handoff tests, 255 Python tests, pinned parity and 26 promotion tests
  passed. QuantMeridian's full local promotion gate passed at code commit
  `e15d1f625bf43ba8bb009d2b06545a79abad9261`, including the real-service
  browser workflow. This is local evidence, not remote CI or production approval.
- Native fresh-context reviewer `/root/identity_goldfish_review` returned
  **LGTM** with no findings after independently checking the full history map
  and the five-file QuantMeridian metadata-only repin.

The owner approved bypassing separate EGM phase turns for the bounded repin
and factual evidence, retaining tests and independent review.
[QuantMeridian PR #249](https://github.com/thatquantguy44/QuantMeridian/pull/249)
contains that repin and its durable review report.

PR #249 merged at `c073864dfb3d5f4152aabdd70578105a9f2be580`; the new accepted
source pin was read back from QuantMeridian `main` and verified. No branch
protections were changed and no unavailable CI job is represented as passing.

The seven writable branches use explicit expected-tip leases and an atomic
push. Original objects remain locally available for the active pre-push
checker until publication is verified. A private recovery bundle is outside
the repository. User-supplied untracked skills/prompts and clean host-created
tree snapshot refs are preserved.

GitHub also exposes old heads in `refs/pull/1/head` through
`refs/pull/5/head`. Replacing writable branches does not purge these retained
closed-PR copies. Hosted cleanup remains separate; no claim of complete
GitHub erasure is made. A source revision ID in an older handoff or acceptance
record is historical evidence, with its replacement in the migration map.

The API reported zero forks. A [prepared Support request](GITHUB_IDENTITY_CLEANUP_REQUEST.txt)
records the retained refs and original objects. The owner chose to submit it
manually; no Support request was sent by this workflow. GitHub determines
whether this personal-metadata removal qualifies for hosted cleanup under its
[published process](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository).
