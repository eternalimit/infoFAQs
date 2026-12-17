# YOUR.ZONE functional gate — remediation candidate
Baseline: 5eb3b29705d892ba373d90e5c2a6e6e5325fc112. This is a staged candidate, not a certified or published release.

## Scope
The application is a local, fictional business learning simulation. Existing engine rules, campaign save keys and company ledger history are preserved. CRM and Manager are one operational ledger. Shop and Factory remain separately financed game campaigns; HQ reports them without pretending that their cash belongs to the company. A production ERP or cross-device identity service is not established.

## Mine closures proposed
- M01/M02: compare persisted bytes before mutations, reject stale clients, pause simulations and warn on storage events; sequential stale regression. Where Web Locks is available, enforce exclusive campaign writer per origin; the legacy no-Web-Locks fallback is byte comparison, not atomic CAS.
- M03: append auditable manager-authorized reinspection or partial acceptance with return or scrap; conserve stock/cents and reject repeats. Return is simulated at book cost.
- M04: malformed records block mutations; quarantine original bytes with confirmation or download before starting over.
- M05/M06: customer edit and history, opportunity edit before booking, closed details and linked order. Booked terms are immutable; cancellation/rebooking uses existing manager controls; no automatic amendment of booked orders.
- M07/M08: manager storage/pageshow refresh, replayed replenishment policy.
- M09/M10: checksummed CRM backup and guarded campaign import. CRM import checks matching company orders. Campaign export includes a versioned SHA-256 envelope where Web Crypto is available. Import validates and merges archived campaigns while preserving prior raw bytes. Legacy unchecksummed backups remain supported; deeper schema validation still needs independent review.
- M11: direct selected-order route, verified customer terms and return link.
- M13: follow-up editing, reopening, deletion with history; representative create/remove with reference guards.
- M12/M14 remain scope decisions: do not synthesize inventory transfers or mutate frozen game economies without an explicit contract. A future opt-in shared inventory transfer requires common SKU/unit definitions, company ownership, versioned source and target transaction IDs, explicit authorization, idempotent posting and compensation, and independent reconciliation. A real multi-user product requires authenticated server-side persistence and authorization, not simulated owner labels.

## Gate
Run the existing Node and browser suites plus newly added adverse regressions. Local rendered browser availability is not established. Do not merge or deploy unless exact candidate checks and independent functional acceptance pass.
