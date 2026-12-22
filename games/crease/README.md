# Crease — continuous world

An original standalone top-down physics game, based on the user's Rushshot core. Explore, fight drones, salvage, and repair without level screens or arena resets. Rushshot's existing files and layout are unchanged.

## Play
Serve this directory on a static HTTP server, or use the production URL https://infofaqs.com/games/crease/ once the release is deployed. Desktop: WASD/arrows, mouse aim/fire. Mobile: drag left to move; hold and drag right to aim/fire. Save, repair, pause, and grid controls remain available.

## Engine
- Exact cloned Rushshot physics source: Git blob 7dcdee5dfe613175b62eebc8c0735df694c7801c; continuous physics extends its Engine independently.
- 384-unit seeded chunks, 9 active blocks, up to 40 prepared blocks, four outstanding generation jobs. The local origin moves with the player and one collision space spans block boundaries.
- Spatial hash broadphase, no reset/shot-settle lifecycle; 256-body and 24-projectile active caps. Excess entities sleep instead of disappearing.
- Worker-based procedural generation. Direction-ranked prefetch hydrates stored changes before activation; if data is late, the player waits at the seam rather than seeing an incorrect regenerated block.

## Persistence
- IndexedDB has separate metadata and compound-key chunk stores. No all-world scan on launch; only active and nearby prepared records enter RAM.
- A checkpoint atomically writes dirty chunk changes and player metadata. When an object migrates, source removal and destination addition commit together; if destination storage is unread, commit waits. Destroyed entities remain destroyed, even after eviction and return.
- Unmodified baseline chunks do not require storage. A one-time migration copies legacy browser-local JSON into IndexedDB and removes the old save only after a successful commit. Normal play never stores the whole world in localStorage.
- Nearby cache uses up to 49 chunk slots. Dirty writes are backpressured; storage errors pause the game without silently discarding changes. A save is acknowledged only when the transaction completes. Checkpoints occur on block shifts, about every five simulated seconds, and on pause/save.
- Browser disk quota is finite, and browser-data deletion removes local progress. It is not a cloud-synced world, and opening multiple concurrent play tabs is not supported. An abrupt termination can lose the uncommitted interval. An unusual chunk can accrue many parked objects, so bounded chunk count is not a fixed byte guarantee.

## Verification
`node --test world.test.cjs` runs deterministic generation, physics, collision seams, persistent identity, 4,000 shifts back and forth over 2,000 modified chunk records, dirty checkpoint/backpressure, and two five-minute simulated runs. The browser suite exercises real IndexedDB including legacy migration, 5,000 keyed records, transaction abort, desktop play, and phone-size portrait/landscape touch control and save restoration on Chromium and WebKit.

`node browser.test.cjs chromium` or `node browser.test.cjs webkit` uses installed Playwright browsers. Chromium tests native multi-pointer input with CDP; WebKit uses a native touchscreen tap and synthetic independent pointer drag streams because the automation API does not offer native multi-touch drag. Physical device performance is not measured.
