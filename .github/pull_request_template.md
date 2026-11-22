## Change

Describe the behavior or documentation changed and the reason.

## Canonical handoff

- [ ] `docs/handoff.md` has a dated checkpoint for every nonempty policy-era commit in this PR; legitimate pre-policy history is exempt.
- [ ] Its current state agrees with the newest entry; item 1 of `Next up` is the stated highest priority.
- [ ] Generated context was refreshed from staged objects and explicitly restaged; older entries remain unchanged.
- [ ] The full-history handoff check passes, including intermediate commits.

## Verification

List the commands run, results, skips, and limitations. Link parity or UAT
evidence when model or UI behavior changes. State if a required check could
not be run. If billing blocks GitHub Actions, mark those jobs **unrun**, cite
local history and project checks, and record the owner's review decision; do
not present local results as a remote CI pass.

## Integration

Identify any QuantMeridian sync-back impact, including files outside the
manifest and contract or rollback checks needed before promotion.
