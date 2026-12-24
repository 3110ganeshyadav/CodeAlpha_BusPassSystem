import { test } from "node:test";
import assert from "node:assert/strict";
import { build } from "esbuild";
import { Miniflare } from "miniflare";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { Script } from "node:vm";
test("Offline entry is a self-contained HTML document with valid JavaScript", () => {
  const source = readFileSync("START_HERE.html", "utf8");
  assert.match(source, /data:image\/webp;base64/);
  assert.match(source, /data:font\/woff2;base64/);
  assert.doesNotMatch(
    source,
    /<script src|<link rel="stylesheet"|src="\/bengaluru.webp"/,
  );
  // React also contains a literal opening script tag inside a string.
  new Script(
    source.slice(
      source.indexOf("<script>") + 8,
      source.lastIndexOf("</script>"),
    ),
  );
});
test("D1 Worker enforces authentication, booking, pricing, seat conflicts, QR replacement and cancellation", async () => {
  const pass = randomUUID();
  const { outputFiles } = await build({
    entryPoints: ["cloud/worker.ts"],
    bundle: true,
    write: false,
    format: "esm",
  });
  const mf = new Miniflare({
    modules: true,
    script: outputFiles[0].text,
    d1Databases: ["DB"],
    compatibilityDate: "2026-05-15",
    bindings: { APP_PASSWORD: pass },
    serviceBindings: {
      ASSETS: () => new Response(readFileSync("web/index.html", "utf8")),
    },
  });
  try {
    const db = await mf.getD1Database("DB");
    for (const s of readFileSync("drizzle/0001_passes.sql", "utf8").split(
      "--> statement-breakpoint",
    ))
      await db.prepare(s.trim()).run();
    const url = "http://localhost/api/passes",
      headers = {
        Authorization: "Basic " + btoa("owner:" + pass),
        "X-Waygo": "1",
        "Content-Type": "application/json",
      };
    assert.equal((await mf.dispatchFetch(url)).status, 401);
    assert.match(
      await (await mf.dispatchFetch("http://localhost/", { headers })).text(),
      /Waygo/,
    );
    const ask = async (p, status = 200) => {
      const r = await mf.dispatchFetch(url, {
        headers,
        ...(p ? { method: "POST", body: JSON.stringify(p) } : {}),
      });
      assert.equal(r.status, status);
      return r.json();
    };
    const trip = makeTrip();
    const book = { op: "book", book: trip };
    const avail = { op: "seats", route: trip.route, date: trip.date };
    assert.deepEqual((await ask(avail)).busy, {});
    await ask({ ...book, book: { ...trip, fare: 1 } }, 409);
    const { ticket } = await ask(book);
    assert.equal((await ask(book)).ticket.code, ticket.code);
    assert.equal((await ask({ op: "list" })).tickets.length, 1);
    assert.deepEqual((await ask(avail)).busy, { "06:00": ["1A"] });
    await ask({ ...book, book: { ...trip, request: randomUUID() } }, 409);
    const fresh = (await ask({ op: "replace", code: ticket.code })).ticket;
    await ask({ op: "check", code: ticket.code }, 404);
    assert.equal(
      (await ask({ op: "check", code: fresh.code })).ticket.code,
      fresh.code,
    );
    await ask({ op: "cancel", code: fresh.code });
    assert.deepEqual((await ask(avail)).busy, {});
    const attempts = await Promise.all(
      Array.from({ length: 12 }, async () => {
        const res = await mf.dispatchFetch(url, {
          method: "POST",
          headers,
          body: JSON.stringify({
            ...book,
            book: { ...trip, request: randomUUID() },
          }),
        });
        await res.text();
        return res.status;
      }),
    );
    assert.equal(attempts.filter((n) => n === 200).length, 1);
    assert.equal(attempts.filter((n) => n === 409).length, 11);
  } finally {
    await mf.dispose();
  }
});
function makeTrip() {
  const date = new Date(Date.now() + 19800000 + 86400000)
    .toISOString()
    .slice(0, 10);
  return {
    rider: "Demo Rider",
    route: "G4F",
    plan: "single",
    fare: 45,
    seat: "1A",
    departure: "06:00",
    request: randomUUID(),
    date,
  };
}
test("The offline wallet persists, serializes simultaneous seat requests, reissues and cancels", async () => {
  await import("fake-indexeddb/auto");
  const { outputFiles } = await build({
    entryPoints: ["core/offline.ts"],
    format: "esm",
    bundle: true,
    write: false,
  });
  const { local } = await import(
    "data:text/javascript;base64," +
      Buffer.from(outputFiles[0].contents).toString("base64")
  );
  const trip = makeTrip();
  const ops = Array.from({ length: 8 }, () =>
    local({ op: "book", book: makeTrip() }),
  );
  const results = await Promise.allSettled(ops);
  assert.equal(results.filter((x) => x.status === "fulfilled").length, 1);
  const { tickets } = await local({ op: "list" });
  assert.equal(tickets.length, 1);
  const { code } = tickets[0];
  const { ticket } = await local({ op: "replace", code });
  await assert.rejects(local({ op: "check", code }));
  assert.equal(
    (await local({ op: "check", code: ticket.code })).ticket.fare,
    45,
  );
  await local({ op: "cancel", code: ticket.code });
  assert.deepEqual(
    (await local({ op: "seats", route: trip.route, date: trip.date })).busy,
    {},
  );
  await local({ op: "book", book: trip });
  await local({ op: "book", book: trip });
  assert.equal((await local({ op: "list" })).tickets.length, 2);
});
