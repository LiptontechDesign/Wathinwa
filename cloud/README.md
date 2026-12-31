# Wathinwa cloud sync (prepared, not active)

The live app remains on its existing device-local storage until Supabase allows an active project to be provisioned. Creation and restoring My Clients Management were rejected by the account's free-project quota.

## Deployment checklist

1. Make an active project accessible. Inspect existing tables. Apply schema.sql only to the agreed project. It creates dedicated Wathinwa resources with row-level security and an authenticated membership list. No existing records are modified.
2. Apply seed.sql, which seeds the fixed 37-item list and the verified KSh 6,132 Carrefour purchases. Rerunning it will not overwrite later edits.
3. Create or identify verified Supabase Auth accounts for the family members. As project administrator, add their Auth user IDs to wathinwa_members for the seeded household. Do not expose service-role credentials.
4. Verify access with both a member and a nonmember, check database advisors, and verify a real Realtime subscription across two sessions.
5. Load the official Supabase JavaScript client with the project's public key. Connect sync.mjs to the shopping UI. Before first sync, preserve the local record; present any differences for import. Send individual user actions to record(), use applyRemote to render/persist remote changes without enqueueing them, and offer local or cloud selection for conflicting edits.
6. Publish only after end-to-end testing. Existing Vercel domain and current local data remain intact.

Run the mock transport test with `node sync.test.mjs`. It exercises two devices, offline outbox persistence and same-item conflict protection. It does not prove a live database is connected.

## Current full-record cloud preparation

The release of the live app includes an **Export complete record (JSON)** option under its options menu. This captures the current shopping data, contribution total, custom items, archived IDs, price modes and receipt migration version. Retain the authoritative phone's record before cloud activation. Do not remove device data until the exact imported server record is verified.

The newer full-record design is in `full-state.sql` and `full-sync.mjs`. It uses a single membership-protected, revisioned JSON snapshot with Realtime and no browser storage. Apply `full-state.sql` after the dedicated household/membership schema, seed only after selecting the authoritative device record, and integrate the adapter into the live UI only once the project is active and an authenticated two-device test succeeds. Disable mutations on failed cloud writes and display conflicts rather than overwriting an unseen update. The cloud adapter does not save any data locally. Auth and actual cloud integration remain blocked until the project can be provisioned.

Run `node full-sync.test.mjs` for a simulated multi-device test of all data fields. This is not an end-to-end Supabase test.
