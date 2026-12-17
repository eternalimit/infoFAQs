# YOUR.FACTORY — Tuna Cannery · Development build

Original game built on the independent YOUR.FACTORY development branch. The
user's cheerful cannery illustration is the playable board, with seven
touchable stations and animated workers. This replaces the former outlet-only
prototype on the development branch; the prior commit remains recoverable.

## Play
1. Tap the loading dock and stock recommended tuna portions and empty cans.
2. Start a shift. Select a worker, then tap the prep/filler, sealer, inspection,
   maintenance or dispatch station. Worker placement changes capacity; tapping
   filler boosts a cycle, QC inspects a batch, and dispatch ships ready cans.
3. Close the week, review results, hire workers and build production lines.
   Win by week 16 with three lines, 85 reputation and positive operating profit
   above Dana's. Negative closing cash means bankruptcy.

The simulation uses fictional market quotes, production cycles and simplified
processing, not real-world food-production instructions. Raw tuna, empty
containers, filled cans, sealed cans and inspected finished cans are separate
costed inventory pools. One tuna portion and one container make one filled can.
Assignment, machine jams, runtime capacity, rival supply allocation, actual
buyer orders, spoilage, wages and finance costs affect results. Integer-cent
ledger reconciliation and physical stock conservation are tested.

The factory uses `your-factory-cannery-v1` storage, separate from both
YOUR.SHOP and the outlet prototype. No old campaign is imported or overwritten.
The public release candidate adds only the four factory game assets to the
exact deployment allowlist. The gameplay files are unchanged from the tested
cannery development build.

Artwork: Richard's supplied Cheerful Tuna Cannery Factory concept; optimized
web-size WebP derivative. Original retained in Library.

## Checks
```
node scripts/your-factory.test.cjs
node scripts/your-factory-ui.test.cjs
node scripts/your-factory-browser.test.cjs chromium
node scripts/your-factory-browser.test.cjs webkit
```

© 2026 Richard Nathan Stein. All rights reserved. Your Company Incorporated.

## Five-factory career (new campaigns)
Default career mode advances from Tuna cannery (1,500 / 6 weeks) to Lemonade bottling
(3,000 / 7), Rice mill (5,000 / 8), Toy factory (8,000 / 9), and Auto assembly
(12,000 / 10). Earn each unlock by shipping the quota and ending with positive
operating profit and nonnegative cash. Classic mode retains the original 16-week rules.
Each factory has its own materials, recipe ratios, market volumes, price range,
capacity, and board. Subsequent factories are funded separately under the selected
financing option; closing inventory, cash, debt, profit and weekly statements from
previous factories are retained in the career records, rather than transferred.
The tuna art is retained; the other factory boards are original schematic artwork
with moving workers, animated output and product-specific machines. Recipes and
costs are simplified game mechanics, not real production instructions.

## One-screen mobile interface
The factory and shift controls stay visible while the lower panel switches among
station actions, supply market, machines, crew, and finance. Open deeper menus
for buyer prices/orders, expansion, records and career progress. Only the
optional detail panel scrolls in portrait gameplay. Home remains available in
the top bar; new campaigns and help are in the game menu. Economy, formulas,
campaign data and artwork are unchanged.

## Manager briefing
The weekly result compares operating profit against Dana, then gives a short
recommendation for the next week. The manager evaluates candidate price and crew
placements by rehearsing temporary copies of the existing simulation, using
recommended stock and prompt jam clearing. Projected results are estimates, not
promises; no purchases, hires, price changes or saves are performed by the adviser.
Mina gives the briefing when hired; otherwise IFFY acts as manager. The Crew
menu also opens the briefing, including a live shift-specific message. The
optional Listen control uses the device's speech synthesis when available.
No new employee class, engine rule or save format is introduced.

## Business skills
Business skills are derived from settled weekly production and financial results:
Purchasing, Production, Quality control, Sales, Management and Finance. Each
earns 0–15 XP per completed week; ranks unlock at 0, 20, 50, 90 and 140 XP.
Level 2 and level 4 unlock two optional business assignments per skill. Complete
an assignment in a subsequent real week that meets its published conditions to
earn the credential. No XP or credentials are awarded by tapping menus or by
reloading. Existing records and completed factories are replayed chronologically,
so old saves receive earned credit and career advancement retains progress.
View Skills in the Crew menu, or the XP line on the weekly report. Level and
credential rewards are progression and optional challenges, not changes to the
economic model, prices, financing, or quota unlock rules. Quality metrics compare
inspected and filled weekly volume, not defect rates or traceable batch yield.
