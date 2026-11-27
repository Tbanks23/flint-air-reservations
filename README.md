# Flint Air regional reservations

A classroom flight desk for Albany, Savannah, Augusta and Atlanta. Search synthetic departures, reserve a numbered seat for each traveler, retrieve a reference, print a receipt or release a group of seats. Administrators maintain airports, aircraft, reusable routes, dated departures, fares and reservations. Each reservation covers one departure. All times are UTC and prices are USD.

![Flight desk](evidence/flight-desk.png)

## Run on your computer

Install Node.js 22.9 or later, npm and MySQL Server 8.0.16 or later (8.0.46 verified). Start MySQL. From MySQL Workbench or the MySQL client, run the following once as a local database administrator. Choose your own password and use that same value in your private .env file.

~~~sql
CREATE DATABASE flint_air CHARACTER SET utf8mb4;
CREATE USER 'flint'@'localhost' IDENTIFIED BY 'choose-a-local-password';
GRANT ALL ON flint_air.* TO 'flint'@'localhost';
~~~

1. Open a terminal inside the source folder containing package.json. Run `npm ci`.
2. On Windows PowerShell, run `Copy-Item .env.example .env`. On macOS/Linux use `cp .env.example .env`. Set DB_PASSWORD in .env to your chosen database password. Adjust host and port if needed.
3. Run `npm run setup` once. This creates eight tables, sample flights seven and eight days after setup, and classroom accounts. Setup requires an empty database and refuses to overwrite existing tables.
4. Run `npm start`. Open **http://127.0.0.1:3000** on that computer. Leave the terminal open. Stop it with Ctrl+C. To resume later, run npm start again.

| Demo role | Email | Local demo password |
|---|---|---|
| Customer | customer@flint.example | FlintDemo2026! |
| Administrator | admin@flint.example | FlintDemo2026! |

Sign in from Flight desk. For a quick demo, choose FL101 from ABY to SAV, add a second passenger, assign two seats, and confirm a $159.00 simulated purchase at the seeded fare. My bookings supports lookup, cancellation and printing. For administration, sign in as admin and open Operations. Airport and flight codes use uppercase letters. The schedule editor takes UTC timestamps and integer cents. Create future schedules if demo dates have passed. Use a fresh customer login or unique references for each tester. The admin can also review and cancel reservations.

## Design and release history

HTML and browser JavaScript call same-origin JSON routes in server.js. mysql2 executes parameterized SQL on InnoDB. bookings.js creates bookings, travelers and payments together. trips.js releases all seats and reverses the simulated payment together. The MySQL unique key on departure and active seat breaks ties between competing requests. The original seat and price stay available on a cancelled receipt. The app uses hashed passwords, role checks and expiring server-side sessions.

| Git tag | Inspect this version for |
|---|---|
| alpha | Search, seat choice, booking and MySQL persistence using a fixed demo customer |
| beta | Account registration and sessions, owner-only lookup, cancellation and seat reuse |
| production | Operations desk, printable receipts, tested integrity and mobile workflow |

See reports/ for the five Word reports and evidence/ for screenshots, the database diagram and test output. See CHANGELOG.md and Codex_Log.md for development notes. A portable copy of the Git history ships in the submission ZIP.

## Repeat the integration tests

Create a separate empty database called flint_test and grant the local app account access to it. In a separate project copy, set DB_NAME=flint_test in .env. Run npm ci, npm run setup and npm test, in that order. The suite checks the database suffix and an empty booking table, starts its own application on 127.0.0.1:3097, creates test data, and restarts its server. Use a fresh disposable database for each repeat. Never point the tests at a database containing real records. Browser walkthrough evidence is in evidence/browser-tests.txt.

## Classroom limitations

Fixed local demo credentials, local-only HTTP, an eight-hour in-memory session, and simulated payments suit a classroom demonstration. Restarting Node signs users out. No airline inventory feed, commercial payment gateway, connecting itineraries or aircraft-overlap planning is integrated. The inventory uses numbered seats with one fare class. One customer owns the entire group booking; cancellation releases the whole group. Deleting records used by other records is restricted. Once a reservation exists, changes to its route, schedule or aircraft require a new record. New fares apply only to new bookings.
