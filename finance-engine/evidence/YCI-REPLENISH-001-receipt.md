# YCI-REPLENISH-001 — repeat business cycle and manager planning

Owner: Richard Stein. To: YCI Manager (PENDING ROUTING — saved receipt, not delivered or acknowledged).
UTC evidence timestamp: 2026-12-17T15:02:58Z.
Authorization: in-chat approval to continue the staged simulation; simulated approvals are not real financial authorization.

## Starting point

Recovered the prior staged sale at
`eternalimit/infoFAQs@2bc9136a06c3de836f25822cd9aec1672b90df93`.
Source state SHA-256: 9bf8fe824a81575a58097203eb7243ee43b02842cab46ff773d1c8ec9a046022.
The original finance engine was not changed. Existing receiving and sales output
reproduced byte-for-byte after extending the common workflow for purchase orders
and read-only manager planning. Original receipt and sales state files are unchanged.

## Manager decision

Simulation policy selected for this test: reorder when available stock is at or below
one unit; target five units; estimated purchase unit cost $1.50. The manager recommends
four units, $6.00, for human-simulated approval. This policy is a test fixture, not
demand forecasting or real-world purchase guidance. Once approved, committed cash is
reserved and the next recommendation is AWAIT_INBOUND; duplicate reordering is not
recommended. A QC hold yields REVIEW_QC rather than another purchase request.

| Measure | Cycle 1 close | Cycle 2 close (carried forward) | Cycle 3 close (separate continuation test) |
|---|---:|---:|---:|
| Cumulative initial capital | $100.00 | $100.00 | $100.00 |
| Cash | $100.25 | $101.75 | $108.25 |
| Stored units | 1 | 2 | 0 |
| Inventory book value | $1.25 | $2.90 | $0.00 |
| Cumulative revenue | $4.00 | $11.50 | $19.00 |
| Cumulative COGS | $2.50 | $6.85 | $10.75 |
| Cumulative profit before other costs | $1.50 | $4.65 | $8.25 |
| Assets/equity | $101.50 | $104.65 | $108.25 |

Cycle 2 received four units at $1.50 (total $6); prior stock was one unit at
$1.25. Five units with total cost $7.25 were available. Three sold at $2.50
(total $7.50); exact weighted-average COGS $4.35, incremental gross profit $3.15.
Closing manager decision: HOLD_STOCK. Cycle 3 uses a separate copy of the second
closing state with a different test policy (reorder point 2, target 3, new unit
cost $1.00): one additional unit purchased, three sold at $2.50, complete depletion.
No additional funding event. The second-cycle state is the authoritative next
save point; the third-cycle branch is test evidence only.

## Execution and acceptance

```sh
node finance-engine/test-employee-replenishment.js /tmp/yci-replenishment-state.json
node finance-engine/test-employee-receiving.js
node finance-engine/test-employee-sales.js
node finance-engine/employee-receiving.js status finance-engine/evidence/YCI-REPLENISH-001-state.json
```

Node v24.24.0; replenishment suite exit 0: 177 checks, 45 Node processes.
Receiving and sales regression checks: 103 and 120 respectively, byte-identical
to prior archived outputs. Replenishment output rerun byte-identical; closing
state fresh-process readback matched receipt. Sources:
[YCI-REPLENISH-001-run.json](YCI-REPLENISH-001-run.json),
[YCI-REPLENISH-001-state.json](YCI-REPLENISH-001-state.json).

| Requirement | Result |
|---|---|
| Existing ledger recovered and original funding preserved | VERIFIED |
| Manager's plan reads actual recorded stock, commitments and cash | VERIFIED |
| Approval bound to order and terms; reject invalid/repeated orders | VERIFIED |
| Commitments stop over-approval of virtual cash | VERIFIED |
| Unreceived cancellation releases commitments without journal posting | VERIFIED |
| Received stock excluded from sale until QC and storage | VERIFIED |
| Failed quality inspection holds inventory and requests review | VERIFIED |
| Two successive replenishments from same company state and single funding event | VERIFIED |
| Weighted average across different purchase costs; no extra revenue or inventory postings | VERIFIED |
| Fresh-process persistence and accounting oracle | VERIFIED |
| Prior receiving and sales regressions unchanged | VERIFIED |
| Independent reviewer, real identity, real authority, or multi-tenant service | OPEN |
| Multiple SKU and real operating expenses, demand uncertainty, supplier/market systems | OPEN |

SHA-256 checks:
```text
d759edbaed920c26a7d44f6391b04251475b0f45e2e0768813a90dd8cab67865  finance-engine/engine.js
1802e1bcdac89c99270aeb07b1a0df7ca8d64511d143f556704235cf3d8fd3e6  finance-engine/employee-receiving.js
a46b1dc4d91d5118f974de7aa45bdf4fd0468514f8780d82149f9abb4c08a608  finance-engine/employee-replenishment.js
5fc5ff7fc61dc3b82c3cfb7586f8677dfd50317e4fb9936c2b235ca68c61f1de  finance-engine/test-employee-replenishment.js
e7e055d88ad42447a513a4c28b8687563363fe1fd73a69a13bb84c9a8d41f8f5  finance-engine/evidence/YCI-REPLENISH-001-run.json
36d1ea51fa0fc6045b8643952ee73774c5d329df483a84fbfe79686081b864f8  finance-engine/evidence/YCI-REPLENISH-001-state.json
```

All transactions are fictional. No live business transactions, physical inspections,
production merge or deployment. Local file lock, checksum and test approval are not
secure production authorization or multi-host concurrency controls. The engine is
not qualified for bank access. Independent human review and release remain HOLD.
