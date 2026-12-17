# YCI-CONSOLE-001 — interactive simulated company management console

Owner: Richard Stein. Scope: owner-approved management interface backed by the staged
company state. Existing live games and website remain unchanged. No actual money,
bank access, physical inspections, real transactions, or commercial customer data.

Baseline: `eternalimit/infoFAQs@2636fa3ed3fd893a89c8501eef2a620eb8e70332`.
Closing-state SHA-256: de0264df1a4c220cc04711d2a5b8f5f53bb6c789a5bc7aca8a2922fc7bd44498.
The finance engine source is unchanged. Common immutable workflow was extracted into
employee-workflow.js and both the Node CLI and browser use it. Browser bundle uses
a small SHA-256 adapter tested against Node, for simulation fingerprints only.

## Console operation

Five views: Overview (financials), Operate (draft sale, purchase, expense), Work queue
(explicit simulated approve, cancel, execute, inspect and store), Inventory (available,
reserved, incoming, held, policy and manager recommendation), Ledger (balances and
journal details). The browser starts from the prior verified two-cycle statement.
Browser-local state is checksummed and replays the same earlier event prefix before
accepting imported state. Export/import JSON and reset to prior verified seed are
available. This is not cloud synchronization, real authentication, bank access,
tamper-proof storage, production concurrency, or a multi-user system.

Build from repository:
```sh
node finance-engine/console/build.js /tmp/yci-console /tmp/YCI-Management-Console.html
node finance-engine/console/test-kernel.js /tmp/yci-console
```

## Evidence

Node v24.24.0. Kernel parity suite 26 checks, exit 0. Hash vectors include empty,
Unicode, block boundary, and one-million-character inputs. Browser bundle replay
matched actual saved seed receipt. Browser and Node transitions were compared
through sale, purchase, storage, and expense. Prior workforce tests all reproduced
byte-for-byte, 565 checks across four suites (103, 120, 177, 165).
Actual kernel output: [YCI-CONSOLE-001-kernel-run.json](YCI-CONSOLE-001-kernel-run.json).

Observed live browser preview at http://127.0.0.1:4173/ (local QA, not a public URL):
- Starting cash $98.75, equity $101.65, net $1.65, two sellable units.
- Created, approved and fulfilled one sale at $2.50; page reload showed cash
  $101.25, equity $102.70, inventory $1.45, one unit, net $2.70.
- Drafted manager's recommended four units at $1.50, approved, received, inspected
  and stored. Five units, inventory $7.45, cash $95.25.
- Drafted, approved and paid a fictional $0.50 expense. Ledger showed cash
  $94.75, inventory $7.45, assets/equity $102.20, no liability, 14 entries, Balanced.
- Standalone HTML loaded the saved browser test state, net $2.20, and the reset
  operation restored the original financials. Preview desktop layout visually
  inspected; CSS responsive layout built, not actual iPhone-device tested.
- The standalone export was rebuilt byte-identically and saved separately as a
  browser-ready deliverable. Browser localStorage behavior depends on host/browser;
  export a JSON backup. Import/export file transfers were not end-to-end tested.

## Deliverable and hosting

Portable export SHA-256:
0a292576edf2d2a64fc7f22da51df6e9366b8f448232acbd25c4412f75282ae4
(62,630 bytes). All CSS and JS are inline; no external data dependencies.
Private Site registration succeeded but source sync exited 128:
`SSL certificate problem: self-signed certificate in certificate chain`.
No private Site deployment verified; do not retry by bypassing TLS verification.
Local build preserved. The portable file is a separate distribution artifact,
not a duplicate repository checkout. No production merge or publication.

Status: local workflow PASS; hosted deployment BLOCKED; independent human release
review OPEN. The UI is for simulation only and uses browser-local state rather than
production service persistence. Real authority never leaves the owner.
