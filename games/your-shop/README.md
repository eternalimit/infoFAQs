# YOUR.SHOP — frozen rule set 2 candidate

See [RULESET.md](RULESET.md) for the owner-directed rule freeze, shared inventory accounting and historical save compatibility. Rival business decisions remain a simplified weekly simulation; their inventory accounting now follows the player's weighted-average method. Rule set 2 daily scores are kept separately from earlier records.

## Start playing
Serve this checkout from its root, for example `python3 -m http.server 8765`,
then open `http://localhost:8765/games/your-shop/`. No backend, real money, or account is required.
The standalone HTML build has the same JavaScript embedded and can also be opened in a
desktop browser. Browser-local saves are scoped to the origin, so a standalone
copy is not the same save storage as infofaqs.com.

1. Choose financing and a manager. Stock is planned from finite supplier offers and the initial shelves are filled up to capacity.
2. Open the doors. Choose a shelf, change its price, refill shelves from the backroom, buy more inventory while trading,
   and help the checkout queue during rushes. Pause or change speed to suit your play.
3. Review closing receipts. Stock is planned for the next week; change the plan in
   Shop or compare supplier prices and competition in Market.
4. Hire a permanent cashier or stock clerk under Team. Wages and hiring costs matter.
   Expand when reputation, reserves and time allow it.
5. Earn positive cumulative operating profit strictly higher than both competitors, reach 85 reputation, and build three
   locations before week 16 ends. A negative closing cash balance ends the campaign. The in-game How to play guide explains the goal, weekly actions, town controls, expansion gates and loss conditions, and preserves historical campaign rules.

## Preservation and decisions
- Existing financing, the four local goods, named competing stores, finite grower supply
  and tiered prices, weighted average inventory, marketing, spoilage, upgrades, daily
  seed and 16-week challenge are retained.
- Live gameplay was adapted from the repository's pre-existing live-floor branch.
  The Claude prototype was played and reviewed for its storefront, visible shelves,
  customer throughput, restocking and employee-driven bottlenecks. No Claude assets or
  source code were copied.
- New campaigns use live v3; saved v2 campaigns continue unchanged. v3 adds finite shelf capacity of 60 units per product per location, a separate backroom, no-cost inventory transfers, and live Market/Team/Money/Goals tabs. Daily v3 records are isolated from v2 scores. The stock clerk fills shelves and reorders when inventory is low. Earlier campaigns continue on their original rules until
  the player explicitly selects Switch to live trading; this preserves their financial
  history, cash, stock, loan, and competition rules. Incoming purchases are locked at
  actual finite supplier quotes and additional restocks consume those same remaining lots.
- Save after gameplay actions and traffic pulses; an interrupted shift resumes paused.
  The game does not simulate closed-app time or surprise players with offline losses.
  Campaigns are archived on this device before starting over; completed records can
  be exported from Money. No server sync, online leaderboard, or real-money gems.
- The live floor models groups of customers per traffic pulse, not an individual
  basket transaction for every animated avatar. The register preserves the quoted
  price of shoppers already in line. Cash is displayed net of actual procurement,
  marketing and temporary staffing; fixed costs and debt service settle at closing.
- Permanent staff are per-location teams, paid each week. Hiring cash is paid when
  hired and expensed once in the next closing period, not charged twice.

## Neighborhood story
- A four-chapter presentation follows the original sixteen-week campaign.
  Dana Mercer personifies Delta Discount; Maya Ortiz, Eli Chen, Rosa Vega and
  Sam Brooks represent recurring shoppers of the four products.
- Market bulletins describe the actual scheduled event, supplier availability
  and compared rival quotes. No additional shocks or price modifiers are applied.
- Each recurring shopper’s display-only relationship score is reconstructed from
  historical fulfillment: +2 for at least 90%, +1 for at least 65%, -2 otherwise
  (0–8, no-demand weeks omitted). It is not a separate customer ledger or an economic
  benefit. Buttons navigate to existing product and market controls.
- Shop appearance honors existing reputation, upgrades and location count.
  Weekly and campaign-end reactions follow actual financial and fulfillment records.
  The financial engine and RULESET.md remain byte-identical to the frozen release.

## Playable shop world
During live v3 trading, the shop opens into an illustrated cutaway interior rather
than a disconnected storefront image and dashboard. Each of four physical shelves
selects the existing product price controls, actual finite stock is shown as packages,
walking shoppers represent real arrivals and departures, and the actual checkout
queue stands beside a tappable cash register. The stockroom is the original free
refill action; bank, wholesale and staffing remain available via the ribbon. Cosmetic
room upgrades reflect existing reputation. Visual feedback cannot execute a second
trade or change the economy. Older rule sets retain their existing UI and rules.

## Verification
```sh
node --check games/your-shop/engine.js
node --check games/your-shop/game.js
node scripts/your-shop.test.cjs
node scripts/your-shop-ui.test.cjs
node --test scripts/craft-engine.test.mjs scripts/artifact-library.test.mjs
```

The UI event-loop runner drives real game event handlers and timer callbacks against
a DOM adapter and checks generated controls and persistent state. It cannot prove
rendered layout or touch geometry. The browser release gate is independent:
```sh
npm install --no-save playwright
npx playwright install chromium webkit
node scripts/your-shop-browser.test.cjs chromium
node scripts/your-shop-browser.test.cjs webkit
```
Browser checks require an available browser executable. Physical iPhone / Safari
playtesting remains distinct from emulated viewport checks.

**Release HOLD:** no production deployment or merge. Do not mark this candidate
commercially release-ready until the rendered browser and physical iPhone gates
have passed and Richard has authorized release.

## Playable neighborhood
In live v3 campaigns, tap Town to enter nine destinations. The rival storefronts show the same real weekly quotes as the wholesale exchange. The farm market, back office and staff room link to existing actions. Visit vacant storefronts to check expansion requirements and open a new location when eligible. Owned locations share the existing network inventory and management. Live time continues away from the shop unless paused. The map adds no new engine rules or saved fields.

## Walkable town
The player avatar travels along three horizontal sidewalks and four connected vertical alleys. Tap a sidewalk to walk there, or tap a building to follow the same route and automatically enter. No on-screen directional or Enter buttons are necessary. Keyboard arrows/WASD and Enter remain available on desktop. Returning outside keeps the avatar at the doorway. Movement is presentation-only and cannot alter stock, money, market lots, or the live trading clock. Live trading continues unless paused; reduced-motion preferences skip the travel animation. Existing ribbon shortcuts remain available.
