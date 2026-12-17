# YCI Finance Engine — 0.1.0

**Status: candidate / HOLD.** This is a standalone financial kernel and virtual ledger for
YOUR.SHOP, YOUR.FACTORY, and future simulated workforce assignments. It is not connected
to a bank, payment provider, or real accounting system. No game file is changed by this
candidate. It is not the full game architecture, nor a production accounting package.

## Recovered from existing game engines

Source baseline: `eternalimit/infoFAQs@fe0a57400b6be91f5d6ccb1da53e312e36f6a05d`.

| Source | Git blob | Shared behavior |
|---|---|---|
| games/your-shop/engine.js | 350233624f2c452efb5f2929d6c493857288a346 | Weighted-average inventory, cost of goods sold, spoilage, weekly cash, operating profit, debt and partner share |
| games/your-factory/engine.js | 38108b8f6995e294d31d14bf669f61bf9eadfde9 | Weighted-average material and WIP pools, production cost, shipments, waste, weekly cash, debt and partner share |

Both games have their own gameplay, markets, competitors, staffing and progression;
those remain outside the kernel. Retail uses decimal dollars and a share calculated
before interest; manufacturing uses integer cents and a share after interest.
The new default is exact integer-cent arithmetic with half-up allocation.
A deliberately named `legacy-dollar` rate option reproduces retail's floating-point
rate-rounding convention. Principal is not an expense. Buying inventory and investing
in equipment are not operating expenses. Conversion costs are capitalized in inventory.
The weekly compatibility result's `net` subtracts partner share to match the game
receipt; the general ledger treats a distribution as equity, not a P&L expense.

## Two interfaces, one set of inventory arithmetic

`pool(qty,cost)`, `receive(pool,qty,cost)`, `issue(pool,qty)`,
`settleInventory({opening,purchased,sold,spoiled})`: pure weighted-average cost
operations with cent conservation and exact final depletion.

`closePeriod({...})`: pure operating-profit, cash, inventory, debt, and finance-policy
reconciliation. Values are cents; rates are integer basis points. The caller decides
legal financing limits, spoilage quantity, and genuine expense classification.

`create()`, `apply(state,event)`, `replay(events)`, `statements(state)`: a
generic simulated double-entry ledger with transaction IDs, stock quantity and book
cost, replayable receipts, and balanced financial statements. Events are `fund`,
`borrow`, `buy`, `produce`, `sell`, `writeOff`, `expense`, `interest`,
`capex`, `repay`, and `distribute`. Cash is checked before outflows, quantities
cannot go negative, and duplicate transaction IDs are rejected. The state is returned
as a new value; an exception does not mutate the input.

Example (in Node.js):

```js
const F = require('./engine');
let s = F.create();
s = F.apply(s, {id:'fund-001',type:'fund',amount:10000});
s = F.apply(s, {id:'buy-001',type:'buy',sku:'rice',qty:10,amount:2500});
s = F.apply(s, {id:'sell-001',type:'sell',sku:'rice',qty:4,amount:2000});
console.log(F.statements(s)); // cash 9500; inventory 1500; net 1000
```

## Qualification

Run from the repository using Node.js 24 (no dependencies):

```sh
node finance-engine/test.js
```

The tests compare actual game-generated weekly receipts to the new kernel (not
synthetic stand-ins), verify inventory settlement and a general ledger with known
balances, test rejection/atomicity, and run independent small-number allocation checks.
The suite can also take a directory containing the pinned originals named `shop.js`
and `factory.js`; these must be verified against the Git blobs above.

## Next gate

1. Independently reproduce candidate tests and inspect receipt evidence.
2. Stage adapters for the two game interfaces, preserve legacy saves, and run
   old-vs-new state/receipt parity across scenarios, all factory levels, and player actions.
3. Add a simulated skill workflow that uses the same ledger and requires authorized
   event approval, durable storage and reconciliation.
4. Release only after explicit approval. No production integration or publication yet.

Not qualified: on-disk persistence, access control, authorization, concurrent posting,
real-money processing, complete accounting standards, tax, UI integration, and full-save
migration. Event IDs are deduplicated within one ledger; the JSON state is not tamper-proof.
