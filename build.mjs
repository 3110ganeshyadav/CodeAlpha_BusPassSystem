import fs from "node:fs";
import { build } from "esbuild";
const file = (f) => fs.readFileSync(f, "utf8");
const url = (f, type) =>
  "data:" +
  type +
  ";base64," +
  fs.readFileSync("public/" + f).toString("base64");
const css = file("app/globals.css").replaceAll(
  "/geist.woff2",
  url("geist.woff2", "font/woff2"),
);
const icon = url("waygo.svg", "image/svg+xml");
const photo = url("bengaluru.webp", "image/webp");
fs.mkdirSync("web", { recursive: true });
for (const offline of [true, false]) {
  const bundle = await build({
    entryPoints: ["app/start.tsx"],
    bundle: true,
    write: false,
    minify: true,
    target: "es2022",
    format: "iife",
    define: {
      OFFLINE: String(offline),
      "process.env.NODE_ENV": '"production"',
    },
    jsx: "automatic",
    legalComments: "none",
  });
  const script = bundle.outputFiles[0].text
    .replaceAll("/bengaluru.webp", photo)
    .replaceAll("/waygo.svg", icon)
    .replaceAll("</script", "<\\/script");
  const html =
    '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Waygo | Bengaluru Bus Pass Demo</title><link rel="icon" href="' +
    icon +
    '"><style>' +
    css +
    '</style></head><body><div id="root"></div><noscript>Enable JavaScript to use Waygo.</noscript><script>' +
    script +
    "</script></body></html>";
  if (!html.includes("data:image/webp") || !html.includes("data:font/woff2"))
    throw Error("Missing asset");
  fs.writeFileSync(offline ? "START_HERE.html" : "web/index.html", html);
}
const licences =
  ["react", "react-dom", "scheduler", "lucide-react"]
    .map((n) => n + "\n" + file("node_modules/" + n + "/LICENSE"))
    .join("\n\n") +
  "\n" +
  file("public/geist-license.txt") +
  "\nQR Code Generator 1.4.4 (adapted to ES modules)\n" +
  file("qr/qrcode-generator-license.txt") +
  "\njsQR 1.4.0 (adapted to ES modules)\n" +
  file("qr/jsqr-license.txt");
fs.writeFileSync("THIRD_PARTY_NOTICES.txt", licences);
fs.writeFileSync("web/THIRD_PARTY_NOTICES.txt", licences);
console.log("Built START_HERE.html and web/index.html");
