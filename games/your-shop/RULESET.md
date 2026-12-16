# YOUR.SHOP — Frozen rules, competition version 2

Owner direction (December 15, 2026): correct competing shops' inventory accounting, then freeze the rules. No additional gameplay features or rule changes without explicit owner direction. Defect repairs must preserve this contract. Newly created careers and daily challenges use competition version 2 and live version 3. Prior campaign rules, daily records, and historical financial records must remain intact.

## Player campaign
- One 1,200 sq ft shop, 42 reputation, 16 trading weeks. $6,000 setup and $800 recruitment.
- Financing: $22,000 savings; $34,000 capital including $12,000 debt with $500 principal per week and 1% weekly interest; or $40,000 investor capital with 18% of positive weekly operating profit shared with the investor. Cash after setup: $15,200 / $27,200 / $33,200 respectively.
- Managers: Jamie Lee ($360/wk), Alex Diaz ($490/wk), Morgan Park ($620/wk), with different throughput, demand and reputation effects. Base operating costs $710/shop/week, plus manager wages, staff and upgrade expenses.
- Four local fictional products: lemonade, rice bowls, sprout bites, lemon jars. Set retail prices within product bounds. Wholesale purchase orders draw from finite weekly supplier lots and tiered quotes. The deterministic synthetic market responds to harvests, competing purchases, price, reputation, promotions and events; it is not a real commodity feed.
- Each week has 18 live trading pulses. Shelves hold up to 60 units per product per location; remaining inventory is in the backroom. Transfers are free. Customers reserve inventory at the quoted price, pay on checkout, and may abandon an unserved queue after three pulses. Abandoned goods are returned to stock.
- Permanent cashier: $220 hire, $180/week/shop, +25 checkouts per pulse/shop. Permanent stock clerk: $320 hire, $150/week/shop, auto-refills and orders within actual available supply and cash reserve. Temporary cashier: $180/shop for the current week, +25 checkout capacity/shop. Manual ring-up: up to 12 additional checkouts/shop/pulse, once per pulse. Wages and hiring are accounted for once.
- Optional weekly marketing $0–$600 and local events affect demand and reputation. Cold storage ($1,400, $80/week) reduces spoilage and increases lemonade demand. Loyalty club ($2,000, $65/week) increases demand. Upgrades require $1,000 cash remaining. No upgrades duplicated.
- Expand to at most three locations for $8,500 each. Keep at least $2,000 cash after expansion; second location at 65 reputation, third at 80; at least three weeks between expansions.
- Reputation responds to manager, fulfillment and event participation. Weekly close reconciles actual sales, procurement, operating costs, debt payments and investor share. Negative closing cash ends the campaign as bankrupt. To win by week 16: 3 locations, reputation >=85, positive cumulative operating profit and strictly more cumulative operating profit than both rivals. Otherwise finish without victory.
- Pause, speed and browser-local saving change no underlying economic rules. Archives preserve prior careers and their records; a new challenge does not overwrite past campaign histories. No offline progression, server-side leaderboard, money purchases or real transactions.

## Common inventory accounting: version 2
Both the player and named rivals use the same weighted-average cost allocation:
1. Opening units + delivered units = units sold + units spoiled + closing units.
2. Opening inventory book (integer cents) + actual purchase cost = COGS + spoilage expense + closing book.
3. Allocate COGS using weighted average and round to cents. Allocate spoilage proportionally from the remaining book. Normal spoilage of unsold goods is 14% for lemonade and sprout bites, 4% for rice bowls and lemon jars; player cold storage reduces it to 4%. Unsold inventory remains an asset rather than being written off as purchases.
4. Operating profit = revenue less COGS, spoilage and operating expenses. Cash reflects procurement payments, not COGS; transfers or recording asset cost do not trigger another payment.

Rivals use a simplified deterministic weekly simulation, not individual customer queues or the player's staff and manager choices. Their orders account for stock on hand and available cash. Their allocation includes both published wholesale quote tiers. Their existing decision, fixed-cost ($1,000/location/week when active) and expansion models remain distinct; no claim is made that rival gameplay is identical to the player's live simulation. Accounting treatment and acquisition unit-price schedule are shared. Historical competition version 1 retains the original immediate-expensing accounting; earliest noncompetitive campaigns retain their original four victory targets. Historical daily records remain version specific.

The Phantom / Invisible Hand is a read-only text narrator: it explains signals from this simulation and cannot play for the owner.

## Release and maintenance
Freeze the mechanics above once the tested version is accepted. Require regression checks, independent production verification and Richard's authorization for deployment. Changes to competition, economics, victory, timing or costs require explicit owner direction and a new rules version; do not silently alter active campaigns. Keep earlier save compatibility golden receipts and the version-2 accounting tests.
