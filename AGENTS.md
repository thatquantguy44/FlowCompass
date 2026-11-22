# Repository instructions for agents

Before changing the project, read [docs/handoff.md](docs/handoff.md), starting
with its current state and newest checkpoint entry. That document is the
canonical record of status, stopping point, ordered priorities, verification,
and the next pickup. Read [docs/SPEC.md](docs/SPEC.md) for requirements and
contracts. Other handoffs and roadmaps defer to the master's project order.

For every nonempty project commit, update the reviewed handoff fields, prepend
a dated checkpoint entry, refresh generated context against the staged snapshot,
and restage the handoff. Preserve older entries verbatim; add a new correction
entry when a historical statement needs clarification. Never invent test
results, commits, remotes, or completed work.

Use the mode selected by the handoff tool. Git works locally without a remote.
If Git is unavailable, use the explicit filesystem checkpoint procedure in
[docs/HANDOFF_WORKFLOW.md](docs/HANDOFF_WORKFLOW.md). Do not switch modes to
bypass a failed Git check. A filesystem checkpoint does not prove a Git commit,
push, or CI result.

Follow [CONTRIBUTING.md](CONTRIBUTING.md) and the handoff workflow for exact
commands. Keep generated context machine-owned and human status manually
reviewed. Keep credentials and private data out of tracked files and UAT
fixtures.
