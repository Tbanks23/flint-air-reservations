# Development changes

## Alpha
Created airport, aircraft, account, reusable flight, dated departure, booking, passenger and simulated payment tables. Implemented search, details, multi-passenger booking, active-seat uniqueness and transactional creation. The seeded customer owned all alpha bookings. See evidence/alpha.txt and evidence/alpha.png.

## Beta
1. Added registration, sign-in/out and salted password verification so customers could book under individual accounts.
2. Added owner-filtered booking lists, reference retrieval and an itemized confirmation so customers could find saved reservations.
3. Added atomic cancellation, payment reversal and seat release so a later passenger could reuse the seat. Repeating cancellation is safe.

The alpha schema already contained owner, status, payment and release fields. Beta activated them without a migration. evidence/beta.txt shows the same reference before and after cancellation and the $159.00 group total.

## Production
1. Added administrator maintenance for four inventory record types, schedule/fare editing, and reservation review. Historical itineraries are protected once booked.
2. Added a print action and print stylesheet for a booking receipt.
3. Added integration tests for transactions, competing requests, access control, fare history and restart persistence. Browser checks cover desktop and narrow screens.
4. Fixed an administrator timestamp parsing defect found in the tests. The original date parser appended seconds twice to values already carrying seconds. The corrected format check accepts both minute and second precision. All tests were rerun.

The database tables remain compatible across all three versions. Production adds role-gated routes and uses existing foreign keys and fare snapshots. See evidence/production-tests.txt and evidence/browser-tests.txt.
