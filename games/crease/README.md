# Crease — the world comes to you

Original game design: the player remains in a fixed circular crease. Seeded Rushshot layouts are arranged as concentric wave recipes. A ring contracts inward; when its outside touches the crease radius, the elements activate in the original collision engine. Clear every destructible element in the diameter to release the next ring. Steel walls are retained as non-destructible obstacles until that diameter clears. No spaceship, avatar travel, level menu, loading screen, or stored world map.

## Physics and generation
- `rushshot-original.js` is byte-identical to `games/rushshot-multi/engine.js` (Git blob `1ac721db957a8861c90c19ea8d5dfedbe6482d5c`). No Rushshot files are modified.
- Original certified layout recipes supply all 10,000 sets of objects; Crease places them into a radial arrangement with seed-derived rotation. Original puzzle shot solutions are **not** reused or assumed valid after radial rearrangement.
- Three consecutive recipes are prepared; only the current ring enters the physics engine. After 10,000 source layouts, later wave IDs remain distinct while the source layout catalog cycles with new seeded rotations.
- Collision stepping uses the original engine, plus circular containment. The central cannon rotates and fires infinitely available strikers, up to five in flight. Objects can move and collide inside the crease.
- Tap directly toward a target, hold to continue firing, or use the Fire button. Pause and open the warehouse without advancing simulation.

## YOUR.ZONE — Eventhouse, Lakehouse, pipeline and inventory
This release implements an original **browser-local** system inspired by architectural mechanisms in Microsoft Fabric (event ingestion, lakehouse and data pipeline), SAP EWM (goods receipt, storage bins, warehouse tasks, goods issue), and Metrc (source-to-package lineage and quantity). It does not embed or connect to those proprietary products and does not claim any regulated compliance.

1. A real Rushshot destruction event receives a stable run/wave/entity ID. No historical coordinates, dead body snapshots or generated world blocks are retained.
2. Eventhouse stores that event once. Lakehouse normalizes/validates its identity and source against the seeded wave.
3. The pipeline creates exactly one uniquely traceable handling unit per valid destruction event and records goods receipt in RECEIVING. The demo accounting unit is an **object-equivalent**, not a fabricated physical weight, cash value or recipe yield.
4. Warehouse tasks move existing packages to STOCK. Goods issue can consume available stock through the storage API, but no arbitrary consumption/upgrade gameplay was added. Movement records maintain package and source-event lineage; receipt → task → issue preserves quantity.
5. The eventhouse, lakehouse, pipeline receipts, inventory balances, movements and surviving active-wave checkpoint commit atomically in IndexedDB. Stale concurrent tabs, duplicate/conflicting events, invalid sources and resurrected destroyed entities are rejected. Genuine identical retries are idempotent.
6. On reload, the active wave and inventory are restored. Future rings regenerate from seed; stored destruction accounting is not a physical world archive. Old rejected spaceship prototype saves are not migrated or deleted.

The existing YOUR.ZONE shared company core documents same-origin, browser-local saves, not a deployed server-side eventhouse. This isolated Crease implementation does not alter those records, Rushshot records or existing games. No remote YOUR.ZONE endpoint was located/verified. Cross-device/cloud synchronization and production multi-user governance require a separately approved backend.

References for mechanism design (not claims of actual product integration):
- Microsoft Fabric: https://learn.microsoft.com/en-us/fabric/real-time-intelligence/eventhouse ; https://learn.microsoft.com/en-us/fabric/data-engineering/lakehouse-overview ; https://learn.microsoft.com/en-us/fabric/data-factory/data-factory-overview
- SAP EWM: https://help.sap.com/docs/SAP_EXTENDED_WAREHOUSE_MANAGEMENT
- Metrc: https://www.metrc.com/

## Verification
`node --test world.test.cjs`: deterministic generation across all 10,000 source levels; real sequential collision replay of 300 waves; exact activation boundary; no advance until clear; unique event conservation; resume and warehouse contract. Set `CREASE_FULL_REPLAY=1` to independently play and account for every one of the 10,000 radial source levels. The independent browser suite runs actual Chromium and WebKit at desktop and phone sizes 390×844, 844×390, 320×568. It exercises native touchscreen taps, real IndexedDB atomicity, stale writer checks, exactly-once accounting, package lineage, putaway, layout and reload. Physical mobile hardware is not measured. Public deployment is gated on independent passing results.
