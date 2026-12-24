# Presenting Waygo

## A 30-second introduction

“I built a cloud-based bus pass system called Waygo. A rider selects a route and date, reserves a seat or buys a simulated route pass, then receives a QR code. The server checks the price and the database prevents the same seat being booked twice. Riders can recover tickets from their account and replace a lost code. The app uses a React interface, a serverless Worker and a D1 database. This demonstration uses fictional services and fares.”

## Two-minute demonstration

1. Show the route list and search for G4. Select **Majestic → Electronic City**, tomorrow, a departure and a free seat. Confirm the ₹45 fare.
2. Reopen the same departure. The reserved seat should be unavailable. Return to **My passes** and open the saved ticket. The ticket is upcoming until 30 minutes before the ride.
3. Open **Download pass** to view the PNG. Save the code, click **Replace code** and confirm. Paste the old reference into **Verify pass**. The lookup fails. Verify the replacement from your wallet.
4. Cancel the upcoming booking. The seat becomes available again. The cancelled pass remains in history.
5. Choose **Day pass**, **Today** and **Get pass**. On G4 the demo price is ₹90. Verify it to show **Active**. This pass covers both directions and has no seat assignment.

## Viva questions

**1. What problem does Waygo address?**

It keeps a digital copy of each pass and checks fare and availability at booking time. This reduces paper ticket loss, incorrect fare entry and duplicate seat reservations.

**2. Why use cloud computing?**

The cloud app keeps the record in a shared database. A signed-in rider can recover that record from another device. A serverless Worker runs the booking API without maintaining a dedicated application server.

**3. How is the price calculated?**

Each route has a base fare. A single ride costs the base fare, a day pass costs twice the fare and a 30-day pass costs 30 times the fare. On G4 those prices are ₹45, ₹90 and ₹1,350. The API recomputes the fare and rejects a mismatch.

**4. What if two people choose the same seat?**

Only a confirmed reservation occupies a seat. A database uniqueness rule covers direction, date, departure and seat together. Only one competing insert can hold the same combination. The other rider can choose another seat.

**5. What if a request is retried?**

Each booking attempt has an owner and a request reference. An identical retry with the same reference returns the stored booking. Changed booking details using that reference are rejected. After a connection issue, check My passes before starting a fresh booking.

**6. What does the QR code contain?**

It contains an opaque booking reference. The checker looks up the current account's record. Replacing a code invalidates the old reference. A copied image can still be shown until replacement or expiry. This demo has no separate conductor role or physical identity check.

**7. How does a ticket expire?**

A single ticket can be checked in once from 30 minutes before departure until the scheduled arrival. A day pass ends at midnight. A monthly pass covers 30 consecutive calendar days, including its start date. All times use IST.

**8. How does the application handle peak traffic?**

Stateless Workers can process requests in parallel as the hosting platform allocates compute. Indexed lookups and database constraints keep critical writes small. One D1 database can still limit throughput. The local concurrency tests demonstrate booking consistency. Production capacity needs a separate load test.

**9. How do we improve this for real transit?**

Integrate operator-approved routes and pricing, verified rider and inspector accounts, a payment and refund service, and monitoring. Test peak demand, accessibility and failure recovery before accepting real bookings.
