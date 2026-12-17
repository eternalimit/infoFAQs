# YCI-EXPENSE-001 — operating overhead and financial controls

Owner: Richard Stein. To: YCI Manager (PENDING ROUTING — saved receipt, not delivered or acknowledged).
UTC evidence timestamp: 2026-12-17T15:06:46Z.
Authorization: in-chat approval to introduce operating expenses into the staged simulation.
No real payment, supplier, payroll, bank account, or financial authority is involved.

## Source and purpose

Recovered the closing state of YCI-REPLENISH-001 from
`eternalimit/infoFAQs@03397fe5c78ad5af353fc40dfe24993a0ac6e61b`.
State SHA-256: 36d1ea51fa0fc6045b8643952ee73774c5d329df483a84fbfe79686081b864f8.
The prior state is a two-cycle continuation with $4.65 gross profit and no overhead.
The finance engine remains unchanged. The common workflow now adds expense request,
approval, payment and cancellation as well as read-only manager financial statements.
Purchase and expense approvals share one uncommitted cash limit. Duplicate invoice
references and duplicate payment actions are rejected. Approved expenses reserve
cash but do not post expense until paid. This is a cash-paid overhead model, not
full accrual accounting, accounts payable, payroll, tax or real invoice validation.

## Manager's cumulative simulated statement

| Line | Base after overhead | Break-even stress | Loss stress |
|---|---:|---:|---:|
| Revenue | $11.50 | $11.50 | $11.50 |
| COGS | ($6.85) | ($6.85) | ($6.85) |
| Gross profit | $4.65 | $4.65 | $4.65 |
| Rent | ($1.50) | ($1.50) | ($1.50) |
| Labor | ($1.00) | ($1.00) | ($1.00) |
| Utilities | ($0.50) | ($0.50) | ($0.50) |
| Additional maintenance | $0.00 | ($1.65) | ($2.00) |
| Net income | $1.65 | $0.00 | ($0.35) |
| Net margin | 14.35% | 0.00% | -3.04% |
| Closing cash | $98.75 | $97.10 | $96.75 |
| Inventory | $2.90 | $2.90 | $2.90 |
| Assets/equity | $101.65 | $100.00 | $99.65 |

Amounts selected as hypothetical overhead fixtures; no actual market cost or recurring
expense schedule is implied. The base closing state is the authoritative carry-forward
save point. Break-even and loss branches are separate test scenarios, not actual
subsequent expenses posted to that state. An additional $1.65 of expense would exhaust
base profit at unchanged revenue/cost. Manager recommendation: assess incremental
gross margin and overhead before approving discretionary spending.

## Execution and qualification

```sh
node finance-engine/test-employee-expenses.js /tmp/yci-expenses-state.json
node finance-engine/test-employee-receiving.js
node finance-engine/test-employee-sales.js
node finance-engine/test-employee-replenishment.js
node finance-engine/employee-receiving.js status finance-engine/evidence/YCI-EXPENSE-001-state.json
node finance-engine/employee-receiving.js manager-financials finance-engine/evidence/YCI-EXPENSE-001-state.json
```

Node v24.24.0; expense suite exit 0: 165 checks, 44 fresh Node processes.
All prior 103 receiving, 120 sales, and 177 replenishment checks reproduced
byte-identically; 565 total workforce checks. Expense suite rerun produced
byte-identical output; separate status and manager-financials invocations matched
saved receipt. Actual test output:
[YCI-EXPENSE-001-run.json](YCI-EXPENSE-001-run.json).
Carry-forward state: [YCI-EXPENSE-001-state.json](YCI-EXPENSE-001-state.json).

| Requirement | Result |
|---|---|
| Preserve prior ledger and single funding event | VERIFIED |
| Categorize expenses and require matching simulated approval | VERIFIED |
| Block duplicate references, repeated payments, or canceled/unapproved expense | VERIFIED |
| Prevent expense/purchase cash commitments overlapping | VERIFIED |
| Releasing canceled commitment does not post expense | VERIFIED |
| Posted overhead subtracts from operating profit and cash, not inventory | VERIFIED |
| Replay, persisted restart and independent posting oracle | VERIFIED |
| Correctly distinguish profit, break-even and loss | VERIFIED |
| Prior three workforce regression suites unchanged | VERIFIED |
| Real supplier, real invoice, identity, payroll, tax, accruals, multi-tenant service | OPEN / NOT TESTED |
| Independent reviewer and release authorization | HOLD |

SHA-256:
```text
d759edbaed920c26a7d44f6391b04251475b0f45e2e0768813a90dd8cab67865  finance-engine/engine.js
989bee5b2f1dd05b8bc7753e4f61de99310218bfb0b94fdfcc6fe89d0e0fb776  finance-engine/employee-receiving.js
59f11808949db13452e3651ca1ef08a27f7749bd412a998b5dc68a9771e253f8  finance-engine/employee-replenishment.js
50e11cc9565e39e7958eef10817412881e847ea4589ae8184bcb47663547ead6  finance-engine/employee-expenses.js
d548ce78c9cb16c2c7bd6366105f48f3d4f40c133ea11d0e9afb8094f817267a  finance-engine/test-employee-expenses.js
0eca8f03d1148869bf8ec2aa5a72eeb25815a990535499ab216302752c7d3001  finance-engine/evidence/YCI-EXPENSE-001-run.json
de0264df1a4c220cc04711d2a5b8f5f53bb6c789a5bc7aca8a2922fc7bd44498  finance-engine/evidence/YCI-EXPENSE-001-state.json
```

No production or live-game deployment. Independent test oracle and fresh-process
readback are not independent reviewer signoff. Next gate: expose the common
financial and operations workflow in a usable management interface, with explicit
simulated approvals and a visible evidence trail. Commercial demand remains unproven.
