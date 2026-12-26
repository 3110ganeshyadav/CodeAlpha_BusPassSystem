# Waygo

**CodeAlpha Cloud Computing · Task 3 · Cloud-Based Bus Pass System**

Waygo lets a rider reserve a seat, carry a digital ticket and recover it after losing a screenshot. A route pass covers a full day or 30 consecutive days. The sample network uses Bengaluru place names. All routes, times, fares and seats are simulated. There is no payment or authority to travel.


## Demo preview

![Waygo simulated bus search and pass booking interface](docs/demo.jpg)

Download or clone this repository and open `START_HERE.html` locally to try the offline demo. The screenshot shows sample data, not a live production service.

## Try it first

Extract the ZIP, then open **START_HERE.html** in a recent Chrome or Edge window. The offline demo needs no Python, Node.js or internet. Use a normal browser profile that permits local storage. Changing the file location, clearing site data or changing browsers may make the local wallet unavailable.

1. Keep the default **Majestic → Electronic City** trip for tomorrow. Select **Search buses**, choose a departure, pick a free seat and confirm the ₹45 demo booking.
2. Open **My passes**. Choose the ticket, select **Download pass** and use **Save PNG**. You can also right-click the image and save it.
3. Use **Verify pass** to read the PNG or enter the code. A future ticket is **Upcoming**. For an immediately **Active** pass, choose **Day pass** with the start date **Today**.
4. Try **Replace code** and rescan the old image. The old code will fail. Return to your upcoming single trip to try cancellation and seat release.

| Guide | Purpose |
| --- | --- |
| [First run in Telugu](docs/START_TELUGU.md) | Windows instructions and an example |
| [Demo and viva](docs/DEMO.md) | Short presentation, architecture, questions and answers |
| [Cloud setup](docs/CLOUD.md) | How to run the Worker and D1 edition |
| [Test notes](docs/TESTS.md) | Checks, expected results and limitations |

## Where the data goes

| Edition | Storage | Who can see passes |
| --- | --- | --- |
| Private hosted demo | Cloud D1 database | The signed-in account that created them |
| START_HERE.html | IndexedDB | Whoever has access to that browser profile and file origin |
| Worker source in this ZIP | Your own D1 database | One demo owner protected by a Worker secret |

These wallets are independent. Verify each pass in the same edition and account that issued it. The QR contains a reference. Decoding the image happens in the browser, and the cloud version sends the reference to the server to check the booking. Use sample rider names.

## Code map

- **app/Waygo.tsx** renders the booking form, seat map, wallet and verifier.
- **app/ticket.ts** prepares a PNG in a canvas and reads uploaded images.
- **core/transit.ts** contains demo routes, fares, time windows and status transitions.
- **core/service.ts** validates API calls and writes to D1. **drizzle/0001_passes.sql** defines the table and indexes.
- **core/offline.ts** runs business rules in an IndexedDB transaction. **core/qr.ts** wraps the encoder and decoder.
- **cloud/worker.ts** serves the portable cloud build. **build.mjs** produces both editions.
- **tests/** contains repeatable checks. **THIRD_PARTY_NOTICES.txt** includes the bundled library and font notices.

To rebuild with Node.js 22.13+ or 24, run `npm ci`, `npm run build`, `npm run typecheck` and `npm test` from this folder. The generated web folder can be recreated and is omitted from the archive.
