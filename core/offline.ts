import {
  busyMap,
  change,
  codeFor,
  ensure,
  key,
  makeData,
  newCode,
  sameRequest,
  validateRoute,
  type Op,
  type Result,
  type Ticket,
} from "./transit";

// Run the same business rules in one IndexedDB transaction per operation.
// This is a browser-only demonstration. Cloud bookings use D1.
function apply(list: Ticket[], op: Op, now: number): Result {
  if (op.op === "list") return { tickets: list };
  if (op.op === "seats") {
    validateRoute(op.route, op.date, now);
    const pairs = list
      .filter(
        (t) =>
          t.route === op.route &&
          t.date === op.date &&
          t.plan === "single" &&
          t.status !== "Cancelled",
      )
      .map((t) => ({
        trip: key(t.route, t.date, t.departure!),
        seat: t.seat!,
      }));
    return { busy: busyMap(pairs) };
  }
  if (op.op === "book") {
    const b = makeData(op.book, now);
    const prior = list.find((t) => t.request === b.request);
    if (prior) return { ticket: sameRequest(prior, b) };
    if (b.plan === "single")
      ensure(
        !list.some(
          (t) =>
            t.status !== "Cancelled" &&
            t.route === b.route &&
            t.date === b.date &&
            t.departure === b.departure &&
            t.seat === b.seat,
        ),
        "Seat already booked. Choose a different seat.",
        409,
      );
    const ticket: Ticket = { ...b, status: "Issued", code: newCode() };
    list.unshift(ticket);
    return { ticket };
  }
  const code = codeFor(op.code);
  const index = list.findIndex((t) => t.code === code);
  ensure(
    index >= 0,
    "No matching pass in this browser. Replaced codes no longer work.",
    404,
  );
  if (op.op !== "check") list[index] = change(list[index], op.op, now);
  return { ticket: list[index] };
}
export function local(op: Op): Promise<Result> {
  return new Promise((resolve, reject) => {
    const fallback = () =>
      reject(
        Error(
          "Local storage is unavailable. Allow site data or use the cloud demo.",
        ),
      );
    if (typeof indexedDB === "undefined") {
      fallback();
      return;
    }
    const open = indexedDB.open("waygo-local-v1", 1);
    open.onupgradeneeded = () => open.result.createObjectStore("wallet");
    open.onerror = fallback;
    open.onblocked = fallback;
    open.onsuccess = () => {
      const db = open.result;
      const writing = !["list", "check", "seats"].includes(op.op);
      const tx = db.transaction("wallet", writing ? "readwrite" : "readonly");
      const store = tx.objectStore("wallet");
      let result: Result;
      tx.oncomplete = () => {
        db.close();
        resolve(result);
      };
      tx.onabort = () => {
        db.close();
        fallback();
      };
      const read = store.get("passes");
      read.onsuccess = () => {
        try {
          const list: Ticket[] = read.result || [];
          result = apply(list, op, Date.now());
          if (writing) store.put(list, "passes");
        } catch (error) {
          reject(error);
          tx.abort();
        }
      };
    };
  });
}
