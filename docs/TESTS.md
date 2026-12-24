# Verification notes

Run `npm ci`, `npm run build`, `npm run typecheck` and `npm test` in the source folder. The test data is temporary. No test account or personal database is needed.

| Check | Observed result |
| --- | --- |
| TypeScript | Type check passed |
| Node test suite | All 12 tests passed |
| Catalogue | 20 pairs of stops with both directions and consistent prices |
| Validation | Changed fare, invalid dates, unlisted service and seat, and departed trip rejected |
| Local SQLite contention | 100 simulated requests for the same seat yielded 1 success and 99 conflicts |
| Worker simulator with D1 | 12 competing requests for one released seat yielded 1 success and 11 conflicts |
| Retry and cancellation | An identical retry returned the first ticket. Cancellation freed the seat. |
| Ownership and replacement | A different owner could not read or change a ticket. Old references failed after replacement. |
| Time rules | Single-use check-in succeeded once. IST expiry boundaries for single, day and 30-day passes passed. |
| QR | Generated QR pixels decoded to the original reference. Browser ticket image preview rendered. |
| Offline storage | A simulated IndexedDB test serialized simultaneous bookings. A browser reload restored the wallet. |
| Build and deployment | Standalone Worker dry run passed. The private hosted site loaded departure availability. |

The browser demonstration used a local preview for booking and the standalone HTML served as a static page. The cloud browser did not confirm the PNG download event. The app displays the generated image for manual saving. Test the end-to-end local download and image selection on your own device. The code entry path was verified separately.

These are functional checks. No real payment, operator integration or production-scale traffic test was performed. For a future capacity evaluation, use an isolated staging database, record latency and error rates as concurrent riders increase, and check for duplicate seat allocations after every run.
