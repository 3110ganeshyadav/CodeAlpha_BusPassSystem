import { qr } from "../qr/encode.mjs";
import { read } from "../qr/decode.mjs";
import { displayCode } from "./transit";
export function squares(code: string) {
  const obj = qr(0, "M");
  obj.addData(displayCode(code));
  obj.make();
  const n = obj.getModuleCount();
  const blocks: number[][] = [];
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++)
      if (obj.isDark(y, x)) blocks.push([x + 4, y + 4]);
  return { n: n + 8, blocks };
}
export function scan(data: Uint8ClampedArray, w: number, h: number) {
  const found = read(data, w, h);
  if (!found)
    throw Error(
      "No readable QR found. Try a clearer image or paste the pass code.",
    );
  return found.data;
}
