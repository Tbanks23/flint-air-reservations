# Codex development record

November 27, 2026. Development was completed with Codex in the workspace. The standalone Codex CLI interaction below is distinguished from the workspace-assisted implementation.

| Stage | Instruction or task | Changes and checks |
|---|---|---|
| Scope | User requested the entire assignment and a unique project. | Chose a Georgia regional flight desk, one dated departure per booking, multiple travelers and simulated fares. |
| Alpha | Implement searchable departures and persistent group bookings. | Added MySQL schema/seed, local setup, Node routes and HTML flight desk. Created a booking, then read the passenger, reference and amount from MySQL. |
| Beta | Add customer authentication, lookup and cancellation. | Added hashed passwords, role-aware sessions, owner checks and atomic seat release. Retrieved a two-person reservation before and after cancellation. |
| Production | Implement and test administrator operations, receipts and integrity. | Added operations UI, protected edits, print styling, Node tests and browser walkthrough. Initial schedule test failed because seconds were appended twice. Corrected parser and reran suite. |
| CLI recovery | A standalone CLI run encountered a read-only state directory, then a sandbox initialization error. An older client could not negotiate a supported model. | Retried the current CLI with a writable state directory and zero project-document byte limit for a tool-free prompt. It returned the fare function below. |
| CLI prompt, verbatim | Return only a JavaScript totalFare(fareCents, passengerCount) function. Check integer bounds and safe multiplication. Do not use tools. | Integrated the returned function into fare.js, exported it for bookings.js, and added fare boundary tests. The first F01 run caught that zero passengers were accepted. Tightened the lower bound to one. |
| Browser evidence | Exercise the running interface with fictional data. | Captured real desktop and narrow-screen screenshots. Retried a screenshot after a browser capture timeout. Browser output records the completed workflows. |

The three tagged snapshots preserve the code progression. Tests and screenshots record automated activity. The participant forms are for actual tester observations.
