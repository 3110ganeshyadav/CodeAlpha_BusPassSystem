import {
  Problem,
  ensure,
  validateRoute,
  makeData,
  sameRequest,
  newCode,
  change,
  key,
  busyMap,
  codeFor,
  type Op,
  type Result,
  type Ticket,
} from "./transit";
type Row = { ticket: string; code: string; status: Ticket["status"] };
function parse(r: Row): Ticket {
  return { ...JSON.parse(r.ticket), status: r.status, code: r.code };
}
// The owner comes from the signed-in host, never from the JSON request.
export async function run(
  db: D1Database,
  owner: string,
  op: Op,
  now = Date.now(),
): Promise<Result> {
  ensure(owner, "Sign in to view your passes.", 401);
  ensure(op && typeof op === "object", "Missing details.");
  const stmt = (sql: string, ...args: (string | number | null)[]) =>
    db.prepare(sql).bind(...args);
  if (op.op === "list") {
    const list = await stmt(
      "SELECT code,status,ticket FROM passes WHERE owner=? ORDER BY created DESC",
      owner,
    ).all<Row>();
    return { tickets: list.results.map(parse) };
  }
  if (op.op === "seats") {
    validateRoute(op.route, op.date, now);
    const prefix = key(op.route, op.date, "");
    const out = await stmt(
      "SELECT trip,seat FROM passes WHERE trip>=? AND trip<? AND status!='Cancelled'",
      prefix,
      prefix + "Z",
    ).all<{ trip: string; seat: string }>();
    return { busy: busyMap(out.results) };
  }
  if (op.op === "book") {
    const b = makeData(op.book, now);
    const ref = () =>
      stmt(
        "SELECT code,status,ticket FROM passes WHERE owner=? AND request=?",
        owner,
        b.request,
      ).first<Row>();
    const ticket: Ticket = { ...b, status: "Issued", code: newCode() };
    const trip =
      b.plan === "single" ? key(b.route, b.date, b.departure!) : null;
    // One constraint protects repeated requests and a second protects seat allocation.
    const ins = await stmt(
      "INSERT INTO passes (owner,code,request,slot,trip,seat,ticket,status,created) VALUES(?,?,?,?,?,?,?,'Issued',?) ON CONFLICT DO NOTHING",
      owner,
      ticket.code,
      b.request,
      trip ? trip + "/" + b.seat : null,
      trip,
      b.seat ?? null,
      JSON.stringify(b),
      now,
    ).run();
    if (!ins.meta.changes) {
      const prior = await ref();
      ensure(prior, "Seat already booked. Choose a different seat.", 409);
      return { ticket: sameRequest(parse(prior), b) };
    }
    return { ticket };
  }
  ensure(
    ["check", "use", "replace", "cancel"].includes(op.op),
    "Unknown action.",
  );
  const code = codeFor(op.code);
  const row = await stmt(
    "SELECT code,status,ticket FROM passes WHERE owner=? AND code=?",
    owner,
    code,
  ).first<Row>();
  ensure(
    row,
    "No matching pass in this account. Check the code or open My passes. Replaced codes no longer work.",
    404,
  );
  const t = parse(row);
  if (op.op === "check") return { ticket: t };
  const next = change(t, op.op, now);
  const res = await stmt(
    "UPDATE passes SET code=?, status=?, slot=CASE WHEN ?='Cancelled' THEN NULL ELSE slot END WHERE owner=? AND code=? AND status='Issued'",
    next.code,
    next.status,
    next.status,
    owner,
    code,
  ).run();
  ensure(
    res.meta.changes === 1,
    "This pass changed. Open My passes to check the latest status.",
    409,
  );
  return { ticket: next };
}
export async function api(
  req: Request,
  db: D1Database | undefined,
  owner: string,
) {
  const send = (body: unknown, status = 200) =>
    Response.json(body, {
      status,
      headers: { "Cache-Control": "private, no-store" },
    });
  try {
    ensure(owner, "Please sign in to access Waygo.", 401);
    ensure(db, "The demo database is temporarily unavailable.", 503);
    ensure(
      req.method === "POST" &&
        req.headers.get("x-waygo") === "1" &&
        req.headers.get("sec-fetch-site") !== "cross-site",
      "Invalid request.",
      403,
    );
    const body = await req.text();
    ensure(body.length <= 2000, "Too much data.", 413);
    let op: Op;
    try {
      op = JSON.parse(body);
    } catch {
      throw new Problem("Invalid request.");
    }
    const result = await run(db, owner, op);
    return send({ ...result, serverNow: Date.now() });
  } catch (e) {
    return e instanceof Problem
      ? send({ error: e.message }, e.status)
      : send(
          {
            error:
              "Could not retrieve the latest status. Check My passes before retrying.",
          },
          503,
        );
  }
}
