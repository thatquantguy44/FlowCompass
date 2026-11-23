# Contributing to FlowCompass

Start with [docs/handoff.md](docs/handoff.md): read the current state and the
newest checkpoint entry before choosing work. The master handoff owns project
status, the stopping point, ordered next priorities, verification, and the
next pickup. [docs/SPEC.md](docs/SPEC.md) owns requirements and contracts;
[docs/PLAN.md](docs/PLAN.md) and [docs/ROADMAP.md](docs/ROADMAP.md) provide
supporting background and defer to the master for current project order.

Use the checkpoint procedure in
[docs/HANDOFF_WORKFLOW.md](docs/HANDOFF_WORKFLOW.md) for every nonempty project
commit, including documentation, tests, configuration, and tooling. Update
human-reviewed fields and prepend a dated entry, then refresh generated
context from the staged snapshot and restage the handoff. Keep older entries
verbatim. The checker verifies structure, freshness, and consistency; it does
not decide whether a priority or claim is substantively correct.

Before proposing a change, run the relevant typecheck, unit, service, browser,
parity, and documentation checks described in the master entry and the
[README](README.md). Record exactly what ran and what did not. UAT fixtures
must remain fictional unless the repository owner explicitly approves a
different dataset. Changes intended for QuantMeridian use the reviewed local
port helper and separate integration checks; copying files is not acceptance.

Keep the owner's personal name, personal email and home-directory paths out of
project files, fixtures, screenshots and imported terminal chrome. Use generic
UAT identity labels. Configure Git with an approved account alias and noreply
email before committing; inspect both author and committer identities. Local
Git configuration is not shared with other clones, and changing it does not
redact existing commits or reflogs.

The owner does not plan to pay for GitHub Actions. If billing prevents the
configured jobs from starting, record them as **unrun**, list the exact local
checks performed and their limits, and keep the Git checkpoint hooks active.
The [handoff workflow](docs/HANDOFF_WORKFLOW.md#ci-and-recovery) describes this
review path. Neither a local pass nor this no-pay decision grants production
approval.
