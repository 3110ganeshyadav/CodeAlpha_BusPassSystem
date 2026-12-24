# Running the cloud edition from source

The private hosted demo is already deployed. This optional guide is for a separate installation. It uses a single demo owner. Do not reuse a personal password or publish a secret.

## Local Worker and D1

Install Node.js 22.13+ or 24. In the extracted project folder run these commands.

```sh
npm ci
npm run build
npm run typecheck
npm test
npm run migrate
```

Run the migration once per new local database. It creates the table and indexes. Restarting the server needs no migration.

In the project root, create a private file named `.dev.vars`. Set `APP_PASSWORD` to a long random ASCII value you choose, in the form `APP_PASSWORD="your-own-random-value"`. Keep this file out of source control. Start the local server with `npm run dev` and visit the address it prints. Use username `owner` and the value you chose. If the secret is missing, the Worker returns HTTP 503. Invalid sign-in returns HTTP 401.

## Optional deployment to your own Cloudflare account

A separate deployment uses your account and may incur usage charges. Choose an unused Worker name and database name before deploying. Replace the sample name in the commands too if you change it.

1. Run `npx wrangler login` and `npx wrangler d1 create waygo-demo`.
2. Set the D1 database_id for the DB binding in **wrangler.jsonc** to the ID from the previous command. The packaged ID is a placeholder. Keep the binding name DB.
3. Apply the schema to the new, empty remote database once with `npx wrangler d1 execute DB --remote --file drizzle/0001_passes.sql`.
4. Check the bundle with `npx wrangler deploy --dry-run`. Verify the target name, account and D1 binding. Run `npx wrangler deploy` to publish your copy. The Worker denies access until the secret is set.
5. Run `npx wrangler secret put APP_PASSWORD`. Enter a unique random ASCII secret at the prompt. Use the deployed HTTPS address, username `owner` and this secret. Keep access private. Only use test data.
6. Confirm the unauthenticated page requires a sign-in, then test a booking, a refresh, a code replacement and a cancellation.

## How the editions fit together

The private hosted project uses the host-provided authenticated identity. Its API assigns each record to that identity. The standalone Worker adapter in this folder uses a single demo owner after checking HTTP Basic authentication. All users given that password share one wallet. The host's authentication header is not trusted by this standalone adapter. The browser file calls IndexedDB directly and is a local training mode.

The hosted code and portable Worker share the React components, routes, fare logic, SQL schema and service. The source archive includes the standalone build scripts, with no hosted credentials or hosted user data. A production operator would need per-user authentication, staff permissions, audit records, rate limiting and a tested recovery plan.

## Data model

Each row in **passes** has a current code, owner, request reference, optional seat allocation, route departure key, seat label, ticket details, lifecycle status and creation time. A unique partial allocation is achieved by clearing the unique nullable slot on cancellation. Route passes always have a null slot. A separate unique index on owner and request handles network retries. Owner and departure indexes support wallet and availability reads.

The Worker keeps no in-memory booking state. It checks inputs, recomputes the fare, issues a reference, and inserts with database uniqueness constraints. Conditional writes check the current code, owner and issued status before changing a pass. The database remains authoritative when several clients act on stale seat maps.
