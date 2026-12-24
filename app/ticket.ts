import {
  findRoute,
  plans,
  dateText,
  timeText,
  displayCode,
  type Ticket,
} from "../core/transit";
import { squares, scan } from "../core/qr";
export async function fromImage(file: File) {
  if (
    file.size > 6000000 ||
    !["image/png", "image/jpeg", "image/webp"].includes(file.type)
  )
    throw Error("Select a PNG, JPEG or WebP under 6 MB.");
  const image = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(image.width, image.height));
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(scale * image.width));
  c.height = Math.max(1, Math.round(scale * image.height));
  const ctx = c.getContext("2d")!;
  ctx.drawImage(image, 0, 0, c.width, c.height);
  image.close();
  return scan(
    ctx.getImageData(0, 0, c.width, c.height).data,
    c.width,
    c.height,
  );
}
export function passImage(t: Ticket) {
  const r = findRoute(t.route)!;
  const c = document.createElement("canvas");
  c.width = 920;
  c.height = 1150;
  const g = c.getContext("2d")!;
  g.fillStyle = "white";
  g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = "#1655de";
  g.fillRect(0, 0, 920, 143);
  function line(
    text: string,
    x: number,
    y: number,
    px: number,
    color = "#11243f",
    bold = true,
    max = 804,
  ) {
    g.font = (bold ? "700 " : "400 ") + px + "px Arial";
    g.fillStyle = color;
    g.fillText(text, x, y, max);
  }
  line("Waygo", 58, 88, 52, "white");
  line("DEMO ONLY", 660, 84, 30, "white");
  line(
    plans[t.plan] + "   /   " + r.line + "   /   ₹" + t.fare,
    58,
    220,
    33,
    "#1655de",
  );
  line(
    r.from + "  " + (t.plan === "single" ? "to" : "↔") + "  " + r.to,
    58,
    297,
    45,
  );
  line(t.rider, 58, 365, 34);
  line(
    dateText(t.date, true) +
      (t.plan === "month" ? " – " + dateText(t.end, true) : ""),
    58,
    425,
    32,
    "#46556b",
    false,
  );
  line(
    t.departure
      ? timeText(t.departure) + " IST    •    Seat " + t.seat
      : "Both directions    •    No reserved seat",
    58,
    480,
    31,
    "#46556b",
    false,
  );
  const q = squares(t.code);
  const unit = Math.floor(410 / q.n);
  g.fillStyle = "#061529";
  q.blocks.forEach(([x, y]) =>
    g.fillRect(
      Math.floor((920 - q.n * unit) / 2) + x * unit,
      528 + y * unit,
      unit,
      unit,
    ),
  );
  g.textAlign = "center";
  line(displayCode(t.code), 460, 975, 36);
  line(
    "Verify the current status in Waygo before boarding.",
    460,
    1049,
    26,
    "#44546a",
    false,
  );
  line("SIMULATION ONLY   •   NOT VALID FOR TRAVEL", 460, 1110, 26, "#ba4417");
  return c.toDataURL("image/png");
}
