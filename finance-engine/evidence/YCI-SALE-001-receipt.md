# Work order YCI-SALE-001 — integrated simulated fulfillment

**Owner:** Richard Stein  
**To:** Manager, YCI (PENDING ROUTING — saved for review; no delivery acknowledgement)  
**UTC evidence timestamp:** 2026-12-17T14:43:25Z  
**Authorization:** Owner's in-chat instruction to continue the staged YCI simulation. All approval records, prices, cash, inspection and customer orders are test fixtures, not real financial authority.

## Baseline and scope

Staging save point: `eternalimit/infoFAQs@ab5b63b316de3b010c565a84e01930ac12dd4232`.
Recovered the actual prior receiving-state bytes from its checked-in evidence, with
SHA-256 1132674842318460322fcc81940174c6132a21063c50c491bf42990cb3a6dbb5.
Receiving ended with 3 rice units valued at 375 cents, cash 9625 cents, equity 10000
cents. The financial engine source is unchanged.

Add a sales skill that drafts, approves, reserves, cancels and fulfills orders from
that same persisted company action log. Sales approvals bind the ID, source order,
SKU, quantity and price. Existing reservations are accounted for before another order
can be approved; canceled reservations release stock without posting revenue.

The staged receiving CLI is extended as a common workflow entry point. The existing
receiving test, source state, receipt and prior Git revision remain preserved. The
original receiving regression output is byte-identical after the change.

## Manager's operating report — simulated, not revenue earned in a real business

| Measure | Opening after receiving | Closing after fulfillment |
|---|---:|---:|
| Inventory units | 3 | 1 |
| Unreserved stock | 3 | 1 |
| Cash | $96.25 | $100.25 |
| Inventory book value | $3.75 | $1.25 |
| Cumulative revenue | $0.00 | $4.00 |
| Cost of goods sold | $0.00 | $2.50 |
| Net income (before other costs) | $0.00 | $1.50 |
| Assets / equity | $100.00 | $101.50 |

Two units sold at $2.00 each. Unit cost: $1.25. Gross margin: 37.5%.
The simulated business has one unit available; at the same price it has a potential
$0.75 gross margin before other costs. Suggested next manager action: assess demand,
reorder and expense coverage before authorizing another purchasing cycle. No
commercial demand, margin sustainability or actual sale is established.

## Qualification and evidence

```sh
node finance-engine/test-employee-sales.js /tmp/yci-sales-state.json
node finance-engine/test-employee-receiving.js
node finance-engine/employee-receiving.js status finance-engine/evidence/YCI-SALE-001-state.json
```

Node v24.24.0. Sales suite exit 0: 120 checks, 29 Node processes.
Receiving regression exit 0: 103 checks, 26 Node processes, output byte-identical
to original archived run. Sales suite rerun byte-identical. Fresh-process readback
of closing sales state matched receipt. Raw sales output:
[YCI-SALE-001-run.json](YCI-SALE-001-run.json); closing persisted state:
[YCI-SALE-001-state.json](YCI-SALE-001-state.json).

| Acceptance criterion | Outcome |
|---|---|
| Carry forward original receiving ledger with one purchase | VERIFIED |
| Sales approval bound to actual terms; reject missing, mismatched or repeated approval | VERIFIED |
| Reservation across two or more customer orders, no overselling | VERIFIED |
| Cancel reservation without financial entry | VERIFIED |
| Reject fulfillment before approval, after cancellation or after fulfillment | VERIFIED |
| Record two units sold once; $4 revenue, $2.50 cost of sales | VERIFIED |
| Separate-process persisted-state recovery and independent postings oracle | VERIFIED |
| Complete depletion of remaining stock in a separate test scenario | VERIFIED |
| Reject new sales before quality-cleared storage | VERIFIED |
| Prior receiving tests and original state unchanged | VERIFIED |
| Real customer, identity, payment, access control, authorized multi-user service | NOT TESTED / OUT OF SCOPE |
| Multiple replenishment work orders on one enterprise state | OPEN — current candidate carries one receipt source and multiple sales orders |
| Independent reviewer and release authorization | OPEN / HOLD |

SHA-256:
```text
d759edbaed920c26a7d44f6391b04251475b0f45e2e0768813a90dd8cab67865  finance-engine/engine.js
99332a2830c65ebd8565b786ec9239da4d79226bc28d49c7a85d057e890d7f39  finance-engine/employee-receiving.js
cfe2888cba21cec5a0e308025dedae3872eedfe058d7f6793cb4d6f1ef7eb142  finance-engine/employee-sales.js
190317c24d35d7bb9dccd50315b3551f7e7dc54c6736d7d2c2ebe84cbca1b776  finance-engine/test-employee-sales.js
4542ffa14d96dd85e1ffddeebbf10022998e95bfc23151b50a71b46e4da65b4d  finance-engine/evidence/YCI-SALE-001-run.json
9bf8fe824a81575a58097203eb7243ee43b02842cab46ff773d1c8ec9a046022  finance-engine/evidence/YCI-SALE-001-state.json
```

**Release:** HOLD. Local verification and separately implemented oracle are not
independent reviewer signoff. No live games, real financial systems or production
deployment changed. The next useful capability is multiple replenishment orders in
one enterprise ledger, enabling a repeated buy-sell cycle.
