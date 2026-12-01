# Local benchmark evidence

Measured on the implementation working tree based on main revision
`3422fb30ba684bbd1bf43ed9afa79fcc5e8edf6b`. The receipt correctly marks
`working_tree_dirty: true`; it is not a measurement of unchanged main.
The enclosing branch checkpoint identifies the code changes.

Command: `npm run benchmark:sxu -- --output .data/funding-benchmark.json`.
Each case warmed once, then ran three measured solves through model construction,
HiGHS and verification. Every sample passed the independent aggregate funding-cost
and hard-use coverage oracle. Full raw receipts remain in ignored `.data/`.

Python 3.12.14; SciPy 1.18.1; NumPy 2.5.5; Linux-6.18.64-x86_64-with-glibc2.41.

| Sources / uses | LP variables | Rows | Nonzeros | Median milliseconds | Oracle annual cost |
| --- | --- | --- | --- | --- | --- |
| 8 / 8 | 65 | 16 | 128 | 3.10 | 0.944 |
| 32 / 32 | 1025 | 64 | 2048 | 22.31 | 6.884 |
| 50 / 50 | 2501 | 100 | 5000 | 66.63 | 14.400 |

These are fictional complete-eligibility funding books in declared native units.
No before/after speedup, production capacity or latency SLO is claimed.
Repeat the command on the final branch commit to produce a fresh receipt.
