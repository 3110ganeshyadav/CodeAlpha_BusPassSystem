"use client";
import React, { useEffect, useRef, useState } from "react";
import {
  BusFront,
  Ticket as TicketIcon,
  ScanLine,
  CircleHelp,
  MapPin,
  CalendarDays,
  Clock3,
  ArrowLeftRight,
  Search,
  ChevronDown,
  ChevronRight,
  ChevronLeft,
  Armchair,
  Sun,
  Check,
  X,
  Copy,
  Download,
  Upload,
  ShieldCheck,
  RefreshCw,
  Bookmark,
  WalletCards,
  Info,
  CalendarRange,
} from "lucide-react";
import {
  plans,
  towns,
  today,
  plusDays,
  slots,
  seats,
  routes,
  findRoute,
  timeText,
  dateText,
  fareFor,
  at,
  validity,
  cancellable,
  displayCode,
  newCode,
  type Plan,
  type Ticket,
  type Op,
  type Result,
  type Route,
} from "../core/transit";
import { squares } from "../core/qr";
import { fromImage, passImage } from "./ticket";
type Call = (op: Op) => Promise<Result>;
const server: Call = async (op) => {
  const r = await fetch("/api/passes", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Waygo": "1" },
    body: JSON.stringify(op),
    signal: AbortSignal.timeout(14000),
  });
  const parsed = (await r.json().catch(() => null)) as
    (Result & { error?: string }) | null;
  if (!r.ok || !parsed)
    throw Error(
      parsed?.error ||
        "Connection interrupted. Open My passes before retrying.",
    );
  return parsed;
};
const caption = (r: Route, p: Plan) =>
  r.from + (p === "single" ? " → " : " ↔ ") + r.to;
const fmtDuration = (m: number) =>
  (m >= 60 ? Math.floor(m / 60) + "h " : "") +
  (m % 60 ? (m % 60) + " min" : "");
const cost = (v: number) => "₹" + v.toLocaleString("en-IN");
const setup = [
  ["single", TicketIcon],
  ["day", Sun],
  ["month", CalendarRange],
] as const;
const nav = [
  ["book", "Book a ride", BusFront],
  ["wallet", "My passes", WalletCards],
  ["verify", "Verify pass", ScanLine],
] as const;
type View = "book" | "results" | "wallet" | "verify";
type Modal =
  | "from"
  | "to"
  | "date"
  | "help"
  | "routes"
  | "seats"
  | "confirm"
  | "ticket"
  | "verified"
  | "cancel"
  | "use"
  | "replace"
  | "image"
  | "profile"
  | "";
function Dialog({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: React.ReactNode;
}) {
  const el = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = el.current!;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog
      ref={el}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === el.current) close();
      }}
    >
      <div className="modal">
        <div className="row spread modalhead">
          <h2>{title}</h2>
          <button className="round" aria-label="Close" onClick={close}>
            <X size={20} />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
function Calendar({
  day,
  pick,
  min,
}: {
  day: string;
  pick: (s: string) => void;
  min: string;
}) {
  const [base, setBase] = useState(day.slice(0, 7) + "-01");
  const m = new Date(base + "T12:00Z"),
    y = m.getUTCFullYear(),
    n = m.getUTCMonth();
  const start = m.getUTCDay(),
    len = new Date(Date.UTC(y, n + 1, 0)).getUTCDate(),
    last = plusDays(min, 30);
  const shift = (x: number) =>
    new Date(Date.UTC(y, n + x, 1)).toISOString().slice(0, 10);
  return (
    <>
      <div className="row shortcuts">
        {[0, 1].map((i) => (
          <button
            key={i}
            className="soft"
            onClick={() => pick(plusDays(min, i))}
          >
            {i ? "Tomorrow" : "Today"}
          </button>
        ))}
      </div>
      <div className="row spread calhead">
        <button
          className="round"
          disabled={base <= min}
          aria-label="Previous month"
          onClick={() => setBase(shift(-1))}
        >
          <ChevronLeft />
        </button>
        <b>
          {m.toLocaleDateString("en-IN", { month: "long", year: "numeric" })}
        </b>
        <button
          className="round"
          aria-label="Next month"
          disabled={shift(1) > last}
          onClick={() => setBase(shift(1))}
        >
          <ChevronRight />
        </button>
      </div>
      <div className="calendar">
        {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((w) => (
          <small key={w}>{w}</small>
        ))}
        {Array.from({ length: start }, (_, i) => (
          <span key={"blank" + i} />
        ))}
        {Array.from({ length: len }, (_, i) => {
          const d = plusDays(base, i);
          return (
            <button
              aria-label={dateText(d, true)}
              key={d}
              disabled={d < min || d > last}
              className={day === d ? "marked" : ""}
              onClick={() => pick(d)}
            >
              {i + 1}
            </button>
          );
        })}
      </div>
      <p className="muted">Book up to 30 days ahead. All times are IST.</p>
    </>
  );
}
function Picker({
  values,
  current,
  pick,
}: {
  values: string[];
  current: string;
  pick: (s: string) => void;
}) {
  const [q, set] = useState("");
  const matching = values.filter((v) =>
    v.toLowerCase().includes(q.trim().toLowerCase()),
  );
  return (
    <>
      <div className="field">
        <Search />
        <input
          autoFocus
          value={q}
          onChange={(e) => set(e.target.value)}
          placeholder="Search stops"
          aria-label="Search stops"
        />
      </div>
      <div className="picklist">
        {matching.map((v) => (
          <button key={v} onClick={() => pick(v)}>
            <MapPin size={17} />
            {v}
            {current === v && <Check className="end" size={18} />}
          </button>
        ))}
        {!matching.length && <p>No stops found. Try another name.</p>}
      </div>
    </>
  );
}
function Badge({ s }: { s: string }) {
  return <span className={"badge " + s}>{s}</span>;
}
function Code({ value }: { value: string }) {
  const { n, blocks } = squares(value);
  return (
    <svg
      className="qr"
      role="img"
      aria-label="Pass QR code"
      viewBox={"0 0 " + n + " " + n}
      shapeRendering="crispEdges"
    >
      <path fill="#fff" d={"M0 0h" + n + "v" + n + "H0z"} />
      <path
        fill="#0b1b32"
        d={blocks.map(([x, y]) => "M" + x + " " + y + "h1v1h-1z").join("")}
      />
    </svg>
  );
}
function Line({ r }: { r: Route }) {
  return (
    <span className={"lineBadge b" + (Math.floor(routes.indexOf(r) / 2) % 4)}>
      <BusFront size={16} />
      {r.line}
    </span>
  );
}
function Details({ t, now }: { t: Ticket; now: number }) {
  const r = findRoute(t.route)!;
  return (
    <>
      <div className="row spread">
        <Line r={r} />
        <Badge s={validity(t, now)} />
      </div>
      <h3 className="journey">{caption(r, t.plan)}</h3>
      <p>
        {plans[t.plan]} · {dateText(t.date, true)}
        {t.plan === "month" && " – " + dateText(t.end, true)}
      </p>
      <p>
        {t.departure
          ? timeText(t.departure) + " IST · Seat " + t.seat
          : "Unlimited rides both ways · No reserved seat"}
      </p>
      <div className="row spread rider">
        <b>{t.rider}</b>
        <b>{cost(t.fare)}</b>
      </div>
    </>
  );
}
function loadFaves(): string[] {
  try {
    return JSON.parse(localStorage.getItem("waygo.saved") || "[]").filter(
      (v: string) => findRoute(v),
    );
  } catch {
    return [];
  }
}
export default function Waygo({
  call: transport = server,
  offline = false,
}: {
  call?: Call;
  offline?: boolean;
}) {
  const [view, setView] = useState<View>("book"),
    [modal, setModal] = useState<Modal>(""),
    [plan, setPlan] = useState<Plan>("single"),
    [route, setRoute] = useState(routes[0]),
    [date, setDate] = useState(""),
    [now, clock] = useState(0);
  const [departure, depart] = useState(""),
    [seat, sit] = useState(""),
    [taken, setTaken] = useState<Record<string, string[]>>({}),
    [ready, loaded] = useState(false),
    [rider, setRider] = useState("Ganesh Yadav"),
    [tickets, setTickets] = useState<Ticket[]>([]),
    [ticket, setTicket] = useState<Ticket | null>(null),
    [code, paste] = useState(""),
    [filter, choose] = useState("All"),
    [saved, setSaved] = useState<string[]>([]),
    [query, search] = useState("");
  const [busy, wait] = useState(false),
    [error, warn] = useState(""),
    [toast, notify] = useState(""),
    [recent, setRecent] = useState(false);
  const [png, setPng] = useState("");
  const offset = useRef(0);
  async function call(op: Op) {
    const data = await transport(op);
    if (data.serverNow !== undefined) {
      offset.current = data.serverNow - Date.now();
      clock(data.serverNow);
    }
    return data;
  }
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined),
    upload = useRef<HTMLInputElement>(null),
    request = useRef(""),
    lock = useRef(false);
  useEffect(() => {
    const t = Date.now();
    clock(t);
    setDate(plusDays(today(t), 1));
    setSaved(loadFaves());
    const tick = setInterval(() => clock(Date.now() + offset.current), 15000);
    return () => {
      clearInterval(tick);
      clearTimeout(timer.current);
    };
  }, []);
  const min = today(now),
    price = fareFor(route, plan);
  const days = plan === "month" ? 30 : 1;
  function note(s: string) {
    notify(s);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => notify(""), 3400);
  }
  function open(m: Modal) {
    warn("");
    search("");
    setModal(m);
  }
  function go(v: View) {
    open("");
    setView(v);
    window.scrollTo(0, 0);
  }
  async function run(fn: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    wait(true);
    warn("");
    try {
      await fn();
    } catch (e) {
      warn(
        e instanceof Error ? e.message : "Something went wrong. Please retry.",
      );
    } finally {
      lock.current = false;
      wait(false);
    }
  }
  function toggle(r: Route) {
    const list = saved.includes(r.id)
      ? saved.filter((x) => x !== r.id)
      : [...saved, r.id];
    setSaved(list);
    try {
      localStorage.setItem("waygo.saved", JSON.stringify(list));
      note(
        list.length > saved.length
          ? "Route saved on this device."
          : "Route removed from saved routes.",
      );
    } catch {
      note("Route changes will last until this tab closes.");
    }
  }
  function openWallet() {
    go("wallet");
    choose("All");
    setTickets([]);
    loaded(false);
    run(async () => {
      setTickets((await call({ op: "list" })).tickets!);
      loaded(true);
    });
  }
  function navTo(v: View) {
    if (busy) return;
    if (v === "wallet") openWallet();
    else {
      if (v === "verify") paste("");
      go(v);
    }
  }
  async function refreshSeats(r = route, d = date) {
    const data = await call({ op: "seats", route: r.id, date: d });
    setTaken(data.busy!);
    loaded(true);
  }
  function begin(r = route, d = date) {
    setRoute(r);
    setDate(d);
    sit("");
    depart("");
    request.current = newCode();
    setRecent(false);
    if (plan !== "single") {
      open("confirm");
      return;
    }
    go("results");
    loaded(false);
    setTaken({});
    run(() => refreshSeats(r, d));
  }
  function chooseStop(v: string) {
    const r =
      modal === "from"
        ? routes.find((x) => x.from === v && x.to === route.to) ||
          routes.find((x) => x.from === v)
        : routes.find((x) => x.from === route.from && x.to === v);
    if (r) setRoute(r);
    open("");
  }
  const chooseDate = (s: string) => {
    setDate(s);
    open("");
    if (view === "results") begin(route, s);
  };
  function close() {
    if (busy) return;
    open("");
  }
  function saveTicket(t: Ticket) {
    setTicket(t);
    setTickets((old) =>
      [t, ...old.filter((x) => x.request !== t.request)].sort(
        (a, b) => b.created - a.created,
      ),
    );
  }
  function book() {
    run(async () => {
      const data = {
        rider,
        route: route.id,
        date,
        plan,
        fare: price,
        request: request.current,
        ...(plan === "single" ? { seat, departure } : {}),
      };
      try {
        const t = (await call({ op: "book", book: data })).ticket!;
        setRecent(true);
        saveTicket(t);
        setView("wallet");
        loaded(false);
        open("ticket");
        choose("All");
        window.scrollTo(0, 0);
        try {
          setTickets((await call({ op: "list" })).tickets!);
          loaded(true);
        } catch {
          loaded(false);
        }
      } catch (e) {
        if (
          plan === "single" &&
          e instanceof Error &&
          e.message.includes("already booked")
        ) {
          sit("");
          open("seats");
          await refreshSeats();
        }
        throw e;
      }
    });
  }
  function inspect(raw: string, verify = false) {
    run(async () => {
      const t = (await call({ op: "check", code: raw })).ticket!;
      saveTicket(t);
      setRecent(false);
      open(verify ? "verified" : "ticket");
    });
  }
  function act(op: "cancel" | "replace" | "use") {
    if (!ticket) return;
    run(async () => {
      const t = (await call({ op, code: ticket.code })).ticket!;
      saveTicket(t);
      setRecent(false);
      open(op === "use" ? "verified" : "ticket");
      if (view === "verify") paste(displayCode(t.code));
    });
  }
  async function copy() {
    if (!ticket) return;
    try {
      await navigator.clipboard.writeText(displayCode(ticket.code));
      const x = document.getElementById("copyCode");
      if (x) {
        x.setAttribute("data-copied", "true");
        setTimeout(() => x.removeAttribute("data-copied"), 1800);
      }
    } catch {
      warn("Select the code shown under the QR to copy it manually.");
    }
  }
  function getImage(file: File) {
    run(async () => {
      paste("");
      const raw = await fromImage(file);
      paste(raw);
      const t = (await call({ op: "check", code: raw })).ticket!;
      saveTicket(t);
      setRecent(false);
      open("verified");
    });
  }
  const err = error && (
    <div className="error" role="alert">
      <Info size={18} />
      <span>{error}</span>
    </div>
  );
  const visible = tickets.filter((t) => {
    const status = validity(t, now);
    return (
      filter === "All" ||
      filter === status ||
      (filter === "Past" && !["Active", "Upcoming"].includes(status))
    );
  });
  const favourites = [...new Set([...saved, "G4F", "335EF", "K8F"])]
    .slice(0, 3)
    .map((id) => findRoute(id)!);
  function bookmark(r: Route) {
    return (
      <button
        className="round star"
        title={saved.includes(r.id) ? "Remove saved route" : "Save route"}
        aria-pressed={saved.includes(r.id)}
        aria-label={"Save " + caption(r, "single")}
        onClick={() => toggle(r)}
      >
        <Bookmark
          fill={saved.includes(r.id) ? "currentColor" : "none"}
          size={19}
        />
      </button>
    );
  }
  const status = ticket ? validity(ticket, now) : "";
  const valid = status === "Active" || status === "Upcoming";
  const headings: Record<Modal, string> = {
    "": "",
    help: "How Waygo works",
    from: "Where are you leaving from?",
    to: "Where are you going?",
    date: plan === "single" ? "Travel date" : "Pass start date",
    routes: "All routes",
    profile: "Rider profile",
    image: "Download pass",
    seats: "Choose a seat",
    confirm: "Review booking",
    ticket: recent ? "Booking confirmed" : "Your pass",
    verified: "Verification result",
    cancel: "Cancel this booking?",
    replace: "Replace this code?",
    use: "Check in this ticket?",
  };
  const bookingDate = date
    ? (date === min
        ? "Today"
        : date === plusDays(min, 1)
          ? "Tomorrow"
          : dateText(date).split(",")[0]) +
      ", " +
      dateText(date, true).split(" ").slice(0, 2).join(" ")
    : "Select date";
  const currentOptions = routes
    .filter((x) => x.from === route.from)
    .map((x) => x.to);
  const activeSlots = slots.filter((t) => date && at(date, t) > now);
  return (
    <div className="shell">
      <header>
        <div className="bound bar row spread">
          <button className="brand" onClick={() => navTo("book")}>
            <img width="40" height="40" src="/waygo.svg" alt="" />
            Waygo
          </button>
          <nav>
            {nav.map(([id, s, Icon]) => (
              <button
                key={id}
                className={
                  (view === "results" ? "book" : view) === id ? "current" : ""
                }
                onClick={() => navTo(id)}
              >
                <Icon size={18} />
                {s}
              </button>
            ))}
          </nav>
          <div className="aux row">
            <button
              className="help"
              onClick={() => open("help")}
              disabled={busy}
            >
              <CircleHelp size={19} />
              Help
            </button>
            <button
              className="avatar"
              disabled={busy}
              aria-label="Rider profile"
              onClick={() => open("profile")}
            >
              GY
            </button>
          </div>
        </div>
      </header>
      <main className="bound">
        {view === "book" && (
          <>
            <section className="hero">
              <img
                className="scenery"
                src="/bengaluru.webp"
                alt="Blue city bus in front of Bengaluru’s Vidhana Soudha"
              />
              <div className="intro">
                <div className="city">
                  <MapPin size={16} strokeWidth={2.3} />
                  Bengaluru
                </div>
                <h1>Where to today?</h1>
                <p>Book a bus ticket or get a city pass.</p>
              </div>
            </section>
            <section className="booking panel">
              <div className="planline row spread">
                <div className="tabs">
                  {setup.map(([id, Icon]) => (
                    <button
                      key={id}
                      aria-pressed={plan === id}
                      onClick={() => setPlan(id)}
                    >
                      <Icon size={18} />
                      {plans[id]}
                    </button>
                  ))}
                </div>
                <div className="smallnote">
                  <i />
                  {offline ? "Offline demo" : "Demo network"}
                </div>
              </div>
              <div className="bookingrow">
                <div className="pair">
                  <button className="pick" onClick={() => open("from")}>
                    <span className="dot" />
                    <span>
                      <small>From</small>
                      <b>{route.from}</b>
                    </span>
                    <ChevronDown size={17} />
                  </button>
                  <button
                    className="swap"
                    aria-label="Swap stops"
                    onClick={() =>
                      setRoute(
                        routes.find(
                          (r) => r.from === route.to && r.to === route.from,
                        )!,
                      )
                    }
                  >
                    <ArrowLeftRight size={17} />
                  </button>
                  <button className="pick second" onClick={() => open("to")}>
                    <MapPin className="pin" size={20} />
                    <span>
                      <small>To</small>
                      <b>{route.to}</b>
                    </span>
                    <ChevronDown size={17} />
                  </button>
                </div>
                <button className="pick date" onClick={() => open("date")}>
                  <CalendarDays size={20} />
                  <span>
                    <small>
                      {plan === "single" ? "Travel date" : "Start date"}
                    </small>
                    <b>{bookingDate}</b>
                  </span>
                  <ChevronDown size={17} />
                </button>
                <button
                  className="primary book"
                  onClick={() => begin()}
                  disabled={!date || busy}
                >
                  {plan === "single" ? (
                    <>
                      <Search size={20} />
                      Search buses
                    </>
                  ) : (
                    <>Get pass · {cost(price)}</>
                  )}
                </button>
              </div>
              {plan !== "single" && (
                <div className="tip">
                  <Info size={16} />
                  <span>
                    {days === 1 ? "One calendar day" : "30 consecutive days"} ·
                    Unlimited rides between these stops in both directions. No
                    seat reservation.
                  </span>
                </div>
              )}
            </section>
            <div className="row spread sectionhead">
              <h2>
                {saved.length ? "Saved & popular routes" : "Popular routes"}
              </h2>
              <button className="textlink" onClick={() => open("routes")}>
                View all routes
                <ChevronRight size={16} />
              </button>
            </div>
            <div className="cards">
              {favourites.map((r) => (
                <article className="routecard panel" key={r.id}>
                  {bookmark(r)}
                  <button
                    className="routebody"
                    onClick={() => begin(r)}
                    disabled={!date || busy}
                  >
                    <Line r={r} />
                    <h3>{caption(r, plan)}</h3>
                    <div className="row spread full">
                      <span className="minor">
                        <Clock3 size={15} />
                        {fmtDuration(r.mins)}
                        <em>·</em>Via {r.via}
                      </span>
                      <strong>{cost(fareFor(r, plan))}</strong>
                    </div>
                  </button>
                </article>
              ))}
            </div>
          </>
        )}
        {view === "results" && (
          <div className="sub">
            <button className="textlink" onClick={() => navTo("book")}>
              <ChevronLeft size={17} />
              Edit trip
            </button>
            <div className="row spread title">
              <div>
                <h1>{caption(route, plan)}</h1>
                <p>
                  {route.line} · Via {route.via} · {fmtDuration(route.mins)} ·
                  IST
                </p>
              </div>
              <button
                className="soft"
                disabled={busy}
                onClick={() => open("date")}
              >
                <CalendarDays size={18} />
                {dateText(date, true)}
              </button>
            </div>
            <div className="row spread sectionhead">
              <h2>Available departures</h2>
              <button
                className="textlink"
                disabled={busy}
                onClick={() => begin()}
              >
                <RefreshCw size={15} />
                Refresh
              </button>
            </div>
            {!ready && (
              <p>
                {busy
                  ? "Checking availability…"
                  : "Could not load seat availability."}
              </p>
            )}
            {ready && !activeSlots.length && (
              <div className="panel empty">
                <h3>No more buses today</h3>
                <button
                  className="soft"
                  onClick={() => begin(route, plusDays(min, 1))}
                >
                  Search tomorrow
                </button>
              </div>
            )}
            {ready &&
              activeSlots.map((t) => {
                const count = seats.length - (taken[t]?.length || 0);
                return (
                  <article className="result panel" key={t}>
                    <Line r={route} />
                    <div className="times">
                      <b>{timeText(t)}</b>
                      <span className="dash" />
                      <b>{timeText(t, route.mins)}</b>
                    </div>
                    <span className="minor">
                      <Armchair size={17} />
                      {count || "No"} seats left
                    </span>
                    <strong>{cost(route.price)}</strong>
                    <button
                      className="soft"
                      disabled={!count || busy}
                      onClick={() => {
                        depart(t);
                        sit("");
                        request.current = newCode();
                        open("seats");
                      }}
                    >
                      {count ? "Select seat" : "Sold out"}
                    </button>
                  </article>
                );
              })}
          </div>
        )}
        {view === "wallet" && (
          <div className="sub">
            <div className="row spread title">
              <div>
                <h1>My passes</h1>
                <p>
                  {offline
                    ? "Bookings on this browser"
                    : "Bookings saved to your private account"}
                </p>
              </div>
              <button className="soft" disabled={busy} onClick={openWallet}>
                <RefreshCw size={16} />
                Refresh
              </button>
            </div>
            <div className="tabs filter">
              {["All", "Active", "Upcoming", "Past"].map((f) => (
                <button
                  aria-pressed={filter === f}
                  key={f}
                  onClick={() => choose(f)}
                >
                  {f}
                </button>
              ))}
            </div>
            {busy && !ready ? (
              <p>Loading passes…</p>
            ) : (
              <>
                <div className="wallet">
                  {visible.map((t) => (
                    <button
                      key={t.code}
                      className="panel passcard"
                      disabled={busy}
                      onClick={() => inspect(t.code)}
                    >
                      <Details now={now} t={t} />
                      <span className="view">
                        <TicketIcon size={17} />
                        View pass
                      </span>
                    </button>
                  ))}
                </div>
                {ready && !visible.length && (
                  <div className="panel empty">
                    <WalletCards size={38} />
                    <h2>
                      {tickets.length
                        ? "No passes in this view"
                        : "Your first ride starts here"}
                    </h2>
                    <p>Tickets and passes appear here after booking.</p>
                    <button className="primary" onClick={() => navTo("book")}>
                      Book a ride
                    </button>
                  </div>
                )}
                {!ready && !busy && <p>Refresh to see all bookings.</p>}
              </>
            )}
          </div>
        )}
        {view === "verify" && (
          <div className="verify sub">
            <div className="bigIcon">
              <ScanLine size={30} />
            </div>
            <h1>Verify a pass</h1>
            <p>
              Look up a pass in {offline ? "this browser" : "your account"} to
              check its current status.
            </p>
            <form
              className="panel"
              onSubmit={(e) => {
                e.preventDefault();
                inspect(code, true);
              }}
            >
              <label>
                Pass code
                <input
                  value={code}
                  maxLength={40}
                  onChange={(e) => paste(e.target.value)}
                  placeholder="WG-XXXX-XXXX-XXXX-XXXX-XXXX"
                />
              </label>
              <button
                className="primary full"
                disabled={busy || !code.trim()}
                type="submit"
              >
                <ShieldCheck size={18} />
                Verify code
              </button>
              <div className="or">or</div>
              <button
                disabled={busy}
                type="button"
                className="soft full"
                onClick={() => upload.current?.click()}
              >
                <Upload size={18} />
                Upload QR image
              </button>
              <input
                hidden
                type="file"
                ref={upload}
                accept="image/png,image/jpeg,image/webp"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) getImage(f);
                  e.target.value = "";
                }}
              />
              <small>
                PNG, JPEG or WebP · Up to 6 MB · Scanned on this device
              </small>
              {err}
            </form>
            <button className="textlink" onClick={openWallet} disabled={busy}>
              Find a code in My passes
            </button>
          </div>
        )}
        {view !== "verify" && !modal && err}
      </main>
      <footer className="bound row spread">
        <span>
          <Info size={15} />
          Demo only · No real travel or payments
        </span>
        <span>Waygo · Bengaluru</span>
      </footer>
      {modal && (
        <Dialog key={modal} title={headings[modal]} close={close}>
          {modal === "image" && ticket && (
            <>
              <img
                className="passPreview"
                src={png}
                alt="Waygo demo ticket image with QR code"
              />
              <a
                className="primary full saveImage"
                download={"Waygo-demo-" + ticket.code.slice(0, 6) + ".png"}
                href={png}
              >
                <Download size={18} />
                Save PNG
              </a>
              <p className="imageTip">
                You can also right-click or press and hold the image to save it.
              </p>
              <button className="textlink full" onClick={() => open("ticket")}>
                Back to pass
              </button>
            </>
          )}

          {(modal === "from" || modal === "to") && (
            <>
              <p>
                {modal === "from"
                  ? "The destination adjusts if there is no direct service."
                  : "Direct routes from " + route.from}
              </p>
              <Picker
                values={modal === "from" ? towns : [...currentOptions].sort()}
                current={modal === "from" ? route.from : route.to}
                pick={chooseStop}
              />
            </>
          )}
          {modal === "date" && (
            <Calendar min={min} day={date} pick={chooseDate} />
          )}
          {modal === "profile" && (
            <>
              <div className="riderinfo">
                <div className="avatar">GY</div>
                <b>Ganesh Yadav</b>
              </div>
              <p>
                {offline
                  ? "Offline demo · Passes stay in this browser."
                  : "Private cloud demo · Your bookings belong to your signed-in account."}
              </p>
              <p>
                Use an example rider name when booking. No payment details or ID
                documents are required.
              </p>
              <button className="primary full" onClick={openWallet}>
                My passes
              </button>
            </>
          )}
          {modal === "help" && (
            <div className="faq">
              <h3>How do I book?</h3>
              <p>
                Choose a ticket type, stops and a date. Single trips include one
                seat. Day and monthly passes cover both directions on the
                selected route for 1 or 30 calendar days.
              </p>
              <h3>How do I find a lost pass?</h3>
              <p>
                Open My passes and download it again. If a code was shared by
                mistake, choose Replace code to invalidate the old copy.
              </p>
              <h3>When can I check in?</h3>
              <p>
                Verify the code or upload your downloaded image. A single trip
                can be checked in once, from 30 minutes before departure until
                its scheduled arrival. Route passes allow repeated checks on
                valid dates.
              </p>
              <h3>Can I cancel?</h3>
              <p>
                Yes, before a single trip departs or before a route pass starts
                at midnight IST.
              </p>
              <p>
                Fictional routes, fares and schedules. No actual operator is
                connected.{" "}
                {offline
                  ? "Offline records are lost if you clear browser storage."
                  : "The cloud database stores the demo rider name and booking details."}
              </p>
              <small>Ganesh Yadav · CodeAlpha Cloud Computing</small>
            </div>
          )}
          {modal === "routes" && (
            <>
              <div className="field">
                <Search />
                <input
                  autoFocus
                  value={query}
                  onChange={(e) => search(e.target.value)}
                  placeholder="Search route number or stop"
                  aria-label="Search routes"
                />
              </div>
              <p>
                {plans[plan]} · {date && dateText(date, true)}
              </p>
              <div className="picklist">
                {(() => {
                  const matches = routes.filter((r) =>
                    (r.line + " " + r.from + " " + r.to)
                      .toLowerCase()
                      .includes(query.trim().toLowerCase()),
                  );
                  return matches.length ? (
                    matches.map((r) => (
                      <div className="row choice" key={r.id}>
                        <button disabled={busy} onClick={() => begin(r)}>
                          <Line r={r} />
                          <span>{caption(r, plan)}</span>
                          <b className="end">{cost(fareFor(r, plan))}</b>
                        </button>
                        {bookmark(r)}
                      </div>
                    ))
                  ) : (
                    <p>No matching service.</p>
                  );
                })()}
              </div>
            </>
          )}
          {modal === "seats" && (
            <>
              <h3>{caption(route, plan)}</h3>
              <p>
                {dateText(date, true)} · {timeText(departure)} IST ·{" "}
                {cost(price)}
              </p>
              <div className="coach">
                <div className="row spread">
                  <small>Front of bus</small>
                  <BusFront size={20} />
                </div>
                <div className="chairs">
                  {seats.map((s) => (
                    <button
                      key={s}
                      aria-pressed={seat === s}
                      disabled={busy || taken[departure]?.includes(s)}
                      onClick={() => {
                        sit(s);
                        warn("");
                      }}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
              <div className="row legend">
                <span>Available</span>
                <span>Selected</span>
                <span>Booked</span>
              </div>
              <button
                className="primary full"
                disabled={!seat || busy}
                onClick={() => open("confirm")}
              >
                {seat ? "Continue with seat " + seat : "Select a seat"}
              </button>
            </>
          )}
          {modal === "confirm" && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                book();
              }}
            >
              <div className="review">
                <div className="row spread">
                  <Line r={route} />
                  <b>{plans[plan]}</b>
                </div>
                <h3>{caption(route, plan)}</h3>
                <p>
                  {dateText(date, true)}
                  {plan === "month"
                    ? " – " + dateText(plusDays(date, 29), true)
                    : ""}
                </p>
                <p>
                  {plan === "single"
                    ? timeText(departure) + " IST · Seat " + seat
                    : "Unlimited rides in both directions · No reserved seat"}
                </p>
              </div>
              <label>
                Rider name
                <input
                  autoComplete="off"
                  required
                  minLength={2}
                  maxLength={40}
                  value={rider}
                  onChange={(e) => setRider(e.target.value)}
                />
              </label>
              <small>Use a sample name. Each pass covers one rider.</small>
              <div className="row spread total">
                Total demo fare<strong>{cost(price)}</strong>
              </div>
              <button
                className="primary full"
                disabled={busy || rider.trim().length < 2}
              >
                {busy ? "Saving…" : "Confirm booking"}
              </button>
              <p className="notice">
                No payment will be taken. This pass is for demonstration only.
              </p>
              {plan === "single" && (
                <button
                  type="button"
                  className="textlink full"
                  disabled={busy}
                  onClick={() => open("seats")}
                >
                  Change seat
                </button>
              )}
            </form>
          )}
          {ticket && (modal === "ticket" || modal === "verified") && (
            <>
              <div className="stub">
                <Details now={now} t={ticket} />
                <div className="tear" />
                {modal === "verified" && (
                  <p className="validation">
                    {status === "Active"
                      ? "Valid now for this demo route."
                      : status === "Upcoming"
                        ? "Recognized, but the travel window has not started."
                        : "Inactive pass. Boarding is unavailable."}
                  </p>
                )}
                {valid && <Code value={ticket.code} />}
                <button
                  className="copy"
                  id="copyCode"
                  onClick={copy}
                  title="Copy pass code"
                >
                  {displayCode(ticket.code)} <Copy size={15} />
                </button>
                <small>Demo only · Not valid for travel</small>
              </div>
              {valid && (
                <>
                  <button
                    className="primary full"
                    disabled={busy}
                    onClick={() => {
                      setPng(passImage(ticket));
                      open("image");
                    }}
                  >
                    <Download size={18} />
                    Download pass
                  </button>
                  {modal === "ticket" && (
                    <button
                      className="soft full"
                      disabled={busy}
                      onClick={() => inspect(ticket.code, true)}
                    >
                      <ScanLine size={18} />
                      Verify this pass
                    </button>
                  )}
                  {modal === "verified" &&
                    status === "Active" &&
                    ticket.plan === "single" && (
                      <button className="soft full" onClick={() => open("use")}>
                        Check in once
                      </button>
                    )}
                  <div className="row ticketlinks">
                    <button
                      className="textlink"
                      disabled={busy}
                      onClick={() => open("replace")}
                    >
                      Replace code
                    </button>
                    {cancellable(ticket, now) && (
                      <button
                        className="textlink danger"
                        disabled={busy}
                        onClick={() => open("cancel")}
                      >
                        Cancel booking
                      </button>
                    )}
                  </div>
                </>
              )}
              {!valid && (
                <button className="soft full" onClick={openWallet}>
                  My passes
                </button>
              )}
            </>
          )}
          {ticket &&
            (modal === "replace" || modal === "cancel" || modal === "use") && (
              <>
                <p>
                  {modal === "replace"
                    ? "The old QR image and code will stop working. Download the new pass after replacing it."
                    : modal === "cancel"
                      ? "This will invalidate the demo pass and release any reserved seat. This cannot be undone."
                      : "The ticket will be marked used and cannot be checked in again."}
                </p>
                <div className="review">
                  <Details now={now} t={ticket} />
                </div>
                <button
                  disabled={busy}
                  className="primary full"
                  onClick={() => act(modal)}
                >
                  {busy
                    ? "Saving…"
                    : modal === "replace"
                      ? "Issue new code"
                      : modal === "cancel"
                        ? "Confirm cancellation"
                        : "Confirm check-in"}
                </button>
                <button
                  className="textlink full"
                  disabled={busy}
                  onClick={() => {
                    setRecent(false);
                    open("ticket");
                  }}
                >
                  Go back
                </button>
              </>
            )}
          {err}
        </Dialog>
      )}
      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </div>
  );
}
