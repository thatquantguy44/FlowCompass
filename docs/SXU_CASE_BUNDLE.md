# SXU historical case bundles

`sxu-case-bundle/1` is an offline, versioned way to carry one reviewed SXU
book, its evidence context, and a checked historical analysis together. Export
it from **Source evidence and current plan** after running an analysis. Open
**Replay case bundle** to check an exported file and explicitly load its book
and context into a fresh workspace copy. Loading never runs a solve or treats
the saved result as current. Use the workspace solve and analysis buttons to
obtain fresh results.

## Included identities and units

The bundle holds the exact browser configuration, `sxu-analysis/1` request
(including its `sxu-context/1` evidence), and the independently checked solve
and analysis result. It records the configuration, request and analysis hashes,
plus canonical input and stored-result hashes. Import recomputes the request
and report identities and independently checks the saved solve and analysis.
The hashes expose mismatches and accidental changes; they are not signatures
or proof of data origin.

Bundles are supported for two unit-declared sources:

| Source kind | Amount unit | Import check |
| --- | --- | --- |
| Unchanged `sxu-source-map/1` packet | Native run currency, e.g. individual USD | Re-run the strict offline preflight on the included packet and compare its complete normalized book content and context with the stored analysis inputs. The browser copy may have a different local book ID. |
| Exact pinned fictional gallery book | Fictional USD millions displayed by the gallery | Recompute the configuration and request hashes and match a versioned, pinned pack entry with SIM book records. No conversion is applied during bundling. |

An arbitrary workspace book, changed source-map book or edited source-map
context has no declared bundle unit under this version and cannot be exported
as a case bundle. Recheck a changed source packet and its evidence before
bundling it. The separate JSON exports remain available for generic books.

## Review boundary

- The original source-map packet, when present, and any source-system name,
  export ID, book ID, timestamp or reconciliation status are supplied claims.
  `origin_authenticated` is always `false`.
- A pinned gallery book declares a fictional display unit. An imported packet
  declares native currency units. Import cannot silently reinterpret a
  gallery amount as individual currency units or perform FX conversion.
- The stored solve and analysis are historical checks. Importing them never
  calls the service or displays them as a fresh allocation. A fresh solve and
  analysis are separate explicit actions.
- SIM content remains subject to the module SIM switch. The replay preview can
  be inspected with SIM off, but loading SIM inputs is blocked.
- The maximum bundle size is 2 MiB. Duplicate JSON keys, unknown bundle
  versions, changed units, mismatched inputs, tampered results and altered
  limitation statements fail import.

Bundle v1 covers the workspace amount solve and source-evidence/current-plan
analysis. Intraday timing and funding-resilience reports keep their separate
versioned exports; a bundle alone makes no timely-payment or rollover claim.

This format is for fictional or explicitly approved UAT data. Trusted
source-system authentication, access, reconciliation, storage and production
integration belong to a separate QuantMeridian review under the
[ownership boundary](SPEC.md#dependencies-and-ownership).
