import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { build } from "esbuild";
const { outputFiles } = await build({
  stdin: {
    contents:
      "export * from './core/transit'; export * from './core/service'; export * from './core/qr';",
    resolveDir: process.cwd(),
  },
  bundle: true,
  format: "esm",
  write: false,
});
const { run, api, routes, fareFor, at, validity, displayCode, scan, squares } =
  await import(
    "data:text/javascript;base64," +
      Buffer.from(outputFiles[0].contents).toString("base64")
  );
const schema = readdirSync("drizzle")
  .filter((f) => f.endsWith(".sql"))
  .sort()
  .map((f) => readFileSync("drizzle/" + f, "utf8"))
  .join("\n");
const now = at("2026-12-24", "14:00");
const ride = {
  route: "G4F",
  date: "2026-12-25",
  plan: "single",
  departure: "06:00",
  seat: "1A",
  rider: "Demo Rider",
  fare: 45,
  request: "abcdefgh-12345678",
};
const book = (props = {}) => ({ op: "book", book: { ...ride, ...props } });
function setup(t) {
  const db = new DatabaseSync(":memory:");
  db.exec(schema);
  t.after(() => db.close());
  // Adapt the actual schema to the small subset of D1 used by the service.
  const store = {
    prepare(sql) {
      const s = db.prepare(sql);
      return {
        bind: (...args) => ({
          all: async () => ({ results: s.all(...args) }),
          first: async () => s.get(...args),
          run: async () => ({ meta: s.run(...args) }),
        }),
      };
    },
  };
  return {
    store,
    act: (op, owner = "A", time = now) => run(store, owner, op, time),
  };
}
test("All 20 routes have matching return services and pass fares", () => {
  assert.equal(routes.length, 40);
  for (const r of routes) {
    const back = routes.find((v) => v.from === r.to && v.to === r.from);
    assert.equal(back.price, r.price);
    assert.equal(fareFor(r, "month"), 30 * r.price);
    assert.equal(fareFor(r, "day"), 2 * r.price);
  }
});
test("Reject changed fares, malformed seats, unknown trips, bad dates and departed buses", async (t) => {
  const { act } = setup(t);
  for (const change of [
    { fare: 1 },
    { seat: "7A" },
    { departure: "09:00" },
    { date: "2026-12-32" },
    { date: "2027-01-24" },
    { date: "2026-12-24" },
    { rider: " " },
    { route: "zz" },
  ])
    await assert.rejects(
      act(book(change)),
      (e) => e.status === 400 || e.status === 409,
    );
  assert.deepEqual((await act({ op: "list" })).tickets, []);
});
test("100 simulated requests for one seat yield one booking and 99 conflicts", async (t) => {
  const { act } = setup(t);
  const results = await Promise.allSettled(
    Array.from({ length: 100 }, (_, i) => act(book(), "user" + i)),
  );
  assert.equal(results.filter((x) => x.status === "fulfilled").length, 1);
  assert.equal(
    results.filter((x) => x.status === "rejected" && x.reason.status === 409)
      .length,
    99,
  );
  assert.deepEqual(
    (await act({ op: "seats", route: ride.route, date: ride.date })).busy,
    { "06:00": ["1A"] },
  );
  assert.deepEqual(
    (await act({ op: "seats", route: "G4R", date: ride.date })).busy,
    {},
  );
});
test("An identical retry returns the same code. Reference reuse for a different trip fails", async (t) => {
  const { act } = setup(t);
  const a = await act(book());
  assert.deepEqual(await act(book()), a);
  await assert.rejects(act(book({ seat: "1B" })), /another trip/);
  assert.equal((await act({ op: "list" })).tickets.length, 1);
});
test("Owner isolation, lost pass recovery, replacement and cancellation freeing a seat", async (t) => {
  const { act } = setup(t);
  const { code } = (await act(book())).ticket;
  assert.equal((await act({ op: "list" })).tickets[0].code, code);
  assert.deepEqual((await act({ op: "list" }, "B")).tickets, []);
  for (const op of ["check", "cancel", "use", "replace"])
    await assert.rejects(act({ op, code }, "B"), (e) => e.status === 404);
  const fresh = (await act({ op: "replace", code })).ticket.code;
  assert.notEqual(fresh, code);
  await assert.rejects(act({ op: "check", code }), (e) => e.status === 404);
  assert.equal(
    (await act({ op: "check", code: displayCode(fresh) })).ticket.code,
    fresh,
  );
  await act({ op: "cancel", code: fresh });
  assert.equal(
    (await act({ op: "check", code: fresh })).ticket.status,
    "Cancelled",
  );
  assert.equal((await act(book(), "B")).ticket.seat, "1A");
});
test("One-time boarding and time boundaries", async (t) => {
  const { act } = setup(t);
  const { ticket } = await act(book());
  const { code } = ticket;
  const time = at(ride.date, ride.departure);
  const check = { op: "use", code };
  assert.equal(validity(ticket, time - 1800001), "Upcoming");
  assert.equal(validity(ticket, time - 1800000), "Active");
  assert.equal(validity(ticket, time + 65 * 60000), "Expired");
  await assert.rejects(act(check));
  await assert.rejects(act({ op: "cancel", code }, "A", time));
  const both = await Promise.allSettled([
    act(check, "A", time),
    act(check, "A", time),
  ]);
  assert.equal(both.filter((x) => x.status === "fulfilled").length, 1);
  assert.equal((await act({ op: "check", code })).ticket.status, "Used");
  await assert.rejects(act(check, "A", time));
});
test("A one-day or 30-day pass is reusable, with IST midnight cutoff and no reserved seat", async (t) => {
  const { act } = setup(t);
  for (const [plan, fare, end] of [
    ["day", 90, "2026-12-24"],
    ["month", 1350, "2027-01-22"],
  ]) {
    const { ticket } = await act(
      book({
        plan,
        fare,
        departure: undefined,
        seat: undefined,
        request: crypto.randomUUID(),
        date: "2026-12-24",
      }),
    );
    assert.equal(ticket.end, end);
    assert.equal(validity(ticket, now), "Active");
    assert.equal(validity(ticket, at(end) + 86400000), "Expired");
    for (const op of ["cancel", "use"])
      await assert.rejects(act({ op, code: ticket.code }));
  }
  assert.deepEqual(
    (await act({ op: "seats", route: ride.route, date: "2026-12-24" })).busy,
    {},
  );
});
test("A pass QR rendered to pixels decodes back to the complete displayed code", async (t) => {
  const { act } = setup(t);
  const { code } = (await act(book())).ticket;
  const { n, blocks } = squares(code),
    w = 920,
    h = 1150,
    u = Math.floor(410 / n);
  const data = new Uint8ClampedArray(w * h * 4).fill(255);
  for (const [x, y] of blocks)
    for (let j = 0; j < u; j++)
      for (let i = 0; i < u; i++) {
        const offset =
          4 * ((528 + y * u + j) * w + Math.floor((w - n * u) / 2) + x * u + i);
        data.fill(0, offset, offset + 3);
      }
  assert.equal(scan(data, w, h), displayCode(code));
});
test("Reject unauthenticated, cross-site, oversized and invalid requests", async (t) => {
  const { store } = setup(t);
  const post = (owner, body, headers = {}) =>
    api(
      new Request("https://example.test/api/passes", {
        method: "POST",
        headers: { "x-waygo": "1", ...headers },
        body,
      }),
      store,
      owner,
    );
  assert.equal((await post("", "{}")).status, 401);
  assert.equal(
    (await post("A", "{}", { "sec-fetch-site": "cross-site" })).status,
    403,
  );
  assert.equal((await post("A", "x".repeat(2001))).status, 413);
  assert.equal((await post("A", "{")).status, 400);
});
