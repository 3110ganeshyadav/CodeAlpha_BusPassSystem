export type Plan = "single" | "day" | "month";
export const plans = {
  single: "Single trip",
  day: "Day pass",
  month: "Monthly pass",
};
export const towns = [
  "Majestic",
  "Electronic City",
  "Whitefield",
  "Indiranagar",
  "Yeshwanthpur",
  "Koramangala",
  "Kempegowda Airport",
  "Silk Board",
  "Jayanagar",
  "Hebbal",
  "Marathahalli",
  "Banashankari",
];
// Fictional service catalogue. Fares are whole Indian rupees, durations in minutes.
const schedule: [string, number, number, number, number, string][] = [
  ["G4", 0, 1, 45, 65, "Silk Board"],
  ["335E", 0, 2, 50, 75, "Marathahalli"],
  ["K8", 4, 3, 35, 50, "Hebbal"],
  ["A9", 0, 6, 110, 90, "Hebbal"],
  ["B7", 3, 5, 25, 35, "Domlur"],
  ["S2", 7, 2, 40, 55, "Marathahalli"],
  ["J5", 8, 0, 25, 35, "Lalbagh"],
  ["H1", 9, 6, 80, 55, "Yelahanka"],
  ["M3", 10, 1, 35, 50, "Silk Board"],
  ["D6", 11, 2, 55, 85, "Silk Board"],
  ["K1", 5, 0, 30, 45, "Richmond Road"],
  ["E1", 7, 1, 25, 25, "Hosa Road"],
  ["W5", 3, 2, 30, 45, "HAL"],
  ["J6", 11, 8, 20, 25, "South End Circle"],
  ["H4", 9, 0, 25, 40, "Mekhri Circle"],
  ["C3", 0, 3, 25, 35, "MG Road"],
  ["M1", 10, 0, 35, 60, "Domlur"],
  ["Y2", 0, 4, 20, 30, "Malleshwaram"],
  ["S7", 7, 0, 30, 55, "Dairy Circle"],
  ["B2", 0, 11, 25, 40, "South End Circle"],
];
export const routes = schedule.flatMap(([line, a, b, price, mins, via]) =>
  [
    [a, b],
    [b, a],
  ].map(([from, to], i) => ({
    line,
    id: line + (i ? "R" : "F"),
    from: towns[from],
    to: towns[to],
    price,
    mins,
    via,
  })),
);
export type Route = (typeof routes)[number];
export const findRoute = (id: string) => routes.find((r) => r.id === id);
export const seats = Array.from(
  { length: 24 },
  (_, i) => Math.floor(i / 4) + 1 + "ABCD"[i % 4],
);
export const slots = Array.from({ length: 9 }, (_, i) => {
  const hh = i * 2 + 6;
  return String(hh).padStart(2, "0") + ":00";
});
export type Selection = {
  route: string;
  date: string;
  plan: Plan;
  departure?: string;
  seat?: string;
};
export type Book = Selection & { rider: string; request: string; fare: number };
export type Data = Book & { end: string; created: number };
export type Saved = "Issued" | "Cancelled" | "Used";
export type Ticket = Data & { status: Saved; code: string };
export type Op =
  | { op: "book"; book: Book }
  | { op: "list" }
  | { op: "check" | "use" | "cancel" | "replace"; code: string }
  | { op: "seats"; route: string; date: string };
export type Result = {
  serverNow?: number;
  tickets?: Ticket[];
  ticket?: Ticket;
  busy?: Record<string, string[]>;
};
export class Problem extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}
export function ensure(ok: unknown, why: string, status = 400): asserts ok {
  if (!ok) throw new Problem(why, status);
}
export const today = (now = Date.now()) =>
  new Date(now + 19800000).toISOString().slice(0, 10);
export const at = (date: string, time = "00:00") =>
  Date.parse(date + "T" + time + ":00+05:30");
export const plusDays = (date: string, n: number) =>
  today(at(date) + 86400000 * n);
export const dateText = (date: string, year = false) =>
  new Date(at(date)).toLocaleDateString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    ...(year ? { year: "numeric" } : { weekday: "short" }),
  });
export const timeText = (time: string, offset = 0) => {
  const h = +time.slice(0, 2) * 60 + Number(time.slice(3)) + offset;
  return (
    (Math.floor(h / 60) % 12 || 12) +
    ":" +
    String(h % 60).padStart(2, "0") +
    " " +
    (h % 1440 >= 720 ? "PM" : "AM")
  );
};
export const fareFor = (r: Route, p: Plan) =>
  p === "month" ? r.price * 30 : p === "day" ? r.price * 2 : r.price;
export const key = (id: string, date: string, departure: string) =>
  [id, date, departure].join("/");
export const formatCode = (s: string) =>
  s
    .toUpperCase()
    .replace(/[\s-]+/g, "")
    .replace(/^WG/, "");
export const displayCode = (s: string) =>
  "WG-" + (s.match(/.{1,4}/g) || []).join("-");
export function newCode() {
  return crypto.randomUUID().replaceAll("-", "").slice(0, 20).toUpperCase();
}
export function validateRoute(id: string, date: string, now: number) {
  const route = findRoute(id);
  ensure(route, "Choose a listed route.");
  ensure(
    typeof date === "string" &&
      /^\d{4}-\d\d-\d\d$/.test(date) &&
      Number.isFinite(at(date)) &&
      today(at(date)) === date &&
      date >= today(now) &&
      date <= plusDays(today(now), 30),
    "Choose today or a date in the next 30 days.",
  );
  return route;
}
export function makeData(b: Book, now = Date.now()): Data {
  ensure(b && typeof b === "object", "Missing trip details.");
  const { route, date, plan, seat, departure, fare, request } = b;
  const r = validateRoute(route, date, now);
  ensure(
    ["single", "day", "month"].includes(plan),
    "Choose a valid pass type.",
  );
  ensure(
    typeof b.rider === "string" &&
      /^[\p{L}\p{M} .'-]{2,40}$/u.test(b.rider.trim()) &&
      /\p{L}/u.test(b.rider),
    "Enter a rider name with 2–40 characters.",
  );
  ensure(
    typeof request === "string" && /^[a-z0-9-]{16,48}$/i.test(request),
    "Booking reference is missing.",
  );
  ensure(
    fare === fareFor(r, plan),
    "Fare changed. Check the fare and try again.",
    409,
  );
  if (plan === "single") {
    ensure(
      seats.includes(seat || "") && slots.includes(departure || ""),
      "Choose a listed service and seat.",
    );
    ensure(
      at(date, departure) > now,
      "Departure has passed. Pick a later service.",
      409,
    );
  } else ensure(!seat && !departure, "A route pass does not reserve a seat.");
  return {
    rider: b.rider.trim().replace(/\s+/g, " "),
    route,
    date,
    plan,
    fare,
    request,
    created: now,
    end: plusDays(date, plan === "month" ? 29 : 0),
    ...(plan === "single" ? { seat, departure } : {}),
  };
}
export function validity(t: Ticket, now = Date.now()) {
  if (t.status !== "Issued") return t.status;
  const single = t.plan === "single",
    start = at(t.date, t.departure);
  const end = single
    ? start + findRoute(t.route)!.mins * 60000
    : at(plusDays(t.end, 1));
  return now >= end
    ? "Expired"
    : now < start - (single ? 1800000 : 0)
      ? "Upcoming"
      : "Active";
}
export function cancellable(t: Ticket, now = Date.now()) {
  return t.status === "Issued" && now < at(t.date, t.departure);
}
export function change(
  t: Ticket,
  op: "cancel" | "replace" | "use",
  now: number,
): Ticket {
  if (op === "cancel") {
    ensure(
      cancellable(t, now),
      "Cancellation is only available before departure or before the start day of a route pass.",
      409,
    );
    return { ...t, status: "Cancelled" };
  }
  if (op === "use") {
    ensure(
      validity(t, now) === "Active" && t.plan === "single",
      "Only active single tickets can be checked in once.",
      409,
    );
    return { ...t, status: "Used" };
  }
  ensure(
    ["Upcoming", "Active"].includes(validity(t, now)),
    "Only active or upcoming passes can be reissued.",
    409,
  );
  return { ...t, code: newCode() };
}
export function codeFor(s: unknown) {
  ensure(typeof s === "string", "Type a pass code.");
  const code = formatCode(s);
  ensure(
    /^[0-9A-F]{20}$/.test(code),
    "Enter the full Waygo code or upload its QR image.",
  );
  return code;
}
export function sameRequest(t: Ticket, b: Book) {
  ensure(
    t.route === b.route &&
      t.date === b.date &&
      t.seat === b.seat &&
      t.departure === b.departure &&
      t.plan === b.plan &&
      t.fare === b.fare &&
      t.rider === b.rider.trim().replace(/\s+/g, " "),
    "This booking reference already belongs to another trip.",
    409,
  );
  return t;
}
export function busyMap(pairs: { trip: string; seat: string }[]) {
  const busy: Record<string, string[]> = {};
  for (const { trip, seat } of pairs) {
    const slot = trip.split("/").at(-1)!;
    (busy[slot] ??= []).push(seat);
  }
  return busy;
}
