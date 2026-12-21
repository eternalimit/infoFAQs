# YOUR ENGINE LAB — Rush / Town release candidate

## Architecture and boundaries
- Campaign retains its v2 progress key, all 10,000 certified boards, original finite-shot rules, and editor.
- Rush runs the same physics at 120 ticks/second. Launches overlap, with a 24-tick cooldown, a maximum of eight active strikers, automatic waves, bounded projectile lifetime, and a repeating high-difficulty board selection after wave 100. Rush does not write company cash.
- Town routes impacts against four operating districts into CompanyHQ.worldPerform, using original Shop, Factory, Customer, Manager and Company engines and their existing save keys. Safe shared writer locks and stale-save checks protect records. Company capital remains a separate, explicit audited transfer in Town Hall. The simulation is browser-local, not a real multi-user or financial platform.
- Artwork is original procedural canvas rendering: metal rails, beveled crates, glow, texture and particles. Reduced-motion preference suppresses shake and debris. No external art assets, server services or paid SDKs.

## R gate
Constructability: the unchanged campaign certification plus the Rush deterministic replay, bounded projectile test, physical wave rollover, full Town SOP execution and actual browser suite are required.
Comfortability: real gestures, desktop and narrow mobile layout, accessible controls, automatic wave transition, visible success receipts, safe mode switch and reduced motion. Positive long-term enjoyment requires human playtesting; no automated test establishes that.
Profitability: separate fictional campaign operating results and company journal must reconcile; losses remain possible, and arcade points are not cash. Production costs are limited to static delivery and operation of existing site (no additional database, network API or compute service). Real-world commercial profitability is NOT established. Break-even monthly active users = fixed monthly costs / (payer conversion × net revenue per payer − variable cost per active user), when contribution is positive. Inputs require actual measured acquisition, retention, pricing and ongoing operating costs. No paid mechanism is added without validation/authorization.

Publication requires passing the functional browser and core gates. Commercial viability is a separate evidence gate, not inferred from simulated profit.

### Prime boss battles
The Rushshot and Genesis journeys now use prime-numbered levels for mobile boss encounters (1,229 per journey). The arena and input controls are unchanged. Bosses patrol continuously, including during shot flight and standard-striker mode; health and speed scale with era. Existing tenth-level guardian milestones remain separate. The previous level-2 barrel combo is now level 4. Campaign, Daily and Build use the unchanged base engine. Prime boss clears have separate saved counters; preexisting saves retain their earned milestones, coins and checkpoints.

### Prime boss combat difficulty
Boss health scales from 2 to 15 (Genesis adds one, up to 16); level 67 has seven health. Starting at level 11, timed blue shields block ordinary hits; Pierce ignores the shield, Heavy deals two damage for two ammo when exposed. Starting at level 31, a missed attack can trigger a visible, interceptable countershot. Hitting the boss interrupts the countershot; four landed enemy shots disable the launcher. No damage occurs simply from waiting or pausing. At level 51 and later, the boss reverses direction and accelerates at half health. Boss levels use non-overlapping volleys to make the counterattack readable. Each successful first clear grants a separate level-scaled Energy bounty. These mechanics are confined to the arena; existing game modes, controls, profile and layout are retained.
