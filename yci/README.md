# YOUR.ZONE shared company core — 001

YOUR.MANAGER and YOUR.CUSTOMER consume the same browser financial engine and
canonical company action log (`yci-console-001`). The engine is an exact extraction
of the identical inline script previously used in both pages. Approval,
fulfillment, and the ledger continue to operate exactly as before. The CRM
module is extracted independently; order submission uses an idempotent
CRM order ID, not a second financial posting.

Company HQ (`/yci/company/`) provides the reconciled balance sheet, revenue,
inventory, sales pipeline, and read-only results from the active shop and
factory campaigns. Currency is integer cents at the reporting boundary;
shop's historical dollars are converted once. Only settled game periods
are counted in operating results. Factory levels' earlier reports are
included once, in sequence, and the exact same skill evaluator is used by
the factory and HQ. Game cash, customer pipeline, and corporate cash
are not added together. Invalid or absent data remains unavailable or
not started; HQ never creates, overwrites, or repairs a save.

Scope: same-browser, same-origin records, not a server database or multi-user
account system. Existing games retain their engine rules and independent
campaign funding. A later explicitly authorized migration may introduce
company-funded business units and a server-backed persistent ledger; that
requires a transaction model, authentication, and a separate migration gate.

Tests: `node --test scripts/company-hq.test.cjs`, existing game test suites,
and Chromium/WebKit mobile tests against a loopback server.
