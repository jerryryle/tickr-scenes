// The sketch city's trades' fronts (docs/long-day-cities.md, "The sketch city's trades"): the
// front door of a kerb facility, drawn for line, and the hanging sign over a trade's door with
// its emblem drawn on it. The chunk draws both in the door's own frame (city.ts
// makeCityChunkBuilder), the wall at z, the street at -z.
import type { Batch } from "../geom.ts";
import { type InkBatch } from "../sketch.ts";
import { SK_INK, SK_PAPER } from "./sketch-style.ts";

// These give the window on each leaf of a kerb door: its middle's height over the sill and its height,
// and on a one-leaf door its inset from the door's sides, on a two-leaf door its width.
export const SK_DOOR_WIN = { y: 1.6, h: 0.6, inset: 0.175 }, SK_WIDE_DOOR_WIN = { y: 1.8, w: 0.6, h: 0.6 };
// A kerb facility's door at (x, z), its half width H and height DH from y0: a paper door in an inked
// frame, its window dark (two on a wide door), its step drawn. The panel and its window stay in the
// fills, inside the depth of the dark doorway FrontDoorFx draws, which draws the window again on each
// swinging leaf.
export function skKerbDoor(s: Batch, k: InkBatch, x: number, z: number, y0: number, H: number, DH: number, wide: boolean) {
  const fz = z - 0.1;
  s.box(x, y0 + DH / 2, z - 0.07, 2 * H, DH, 0.04, SK_PAPER);
  const W1 = SK_DOOR_WIN, W2 = SK_WIDE_DOOR_WIN;
  if (wide) for (const sx of [-1, 1]) s.box(x + sx * H / 2, y0 + W2.y, z - 0.1, W2.w, W2.h, 0.02, SK_INK);
  else s.box(x, y0 + W1.y, z - 0.1, 2 * (H - W1.inset), W1.h, 0.02, SK_INK);
  const fx0 = x - H - 0.09, fx1 = x + H + 0.09, top = y0 + DH + 0.12;
  k.seg(fx0, y0, fz, fx0, top, fz, 0.04); k.seg(fx1, y0, fz, fx1, top, fz, 0.04); k.seg(fx0, top, fz, fx1, top, fz, 0.06);
  if (wide) k.seg(x, y0, fz - 0.01, x, y0 + DH, fz - 0.01);
  else k.seg(x - H + 0.15, y0 + 1.0, fz - 0.01, x + H - 0.15, y0 + 1.0, fz - 0.01);
  k.seg(x - H - 0.25, y0 + 0.03, z - 0.5, x + H + 0.25, y0 + 0.03, z - 0.5, 0.04);
}

// The emblems: each a set of lines in a unit square (u across the board, v up), drawn on both
// faces of the hanging sign.
type SkLines = number[][][];
const skCircle = (cu: number, cv: number, ru: number, rv = ru, n = 14, a0 = 0, a1 = Math.PI * 2): number[][] => {
  const p: number[][] = [];
  for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; p.push([cu + Math.cos(a) * ru, cv + Math.sin(a) * rv]); }
  return p;
};
const SK_EMBLEM: Record<string, SkLines> = {
  pencil: [[[0.1, 0.38], [0.68, 0.38], [0.92, 0.5], [0.68, 0.62], [0.1, 0.62], [0.1, 0.38]], [[0.68, 0.38], [0.68, 0.62]], [[0.84, 0.46], [0.92, 0.5], [0.84, 0.54]], [[0.2, 0.38], [0.2, 0.62]], [[0.1, 0.5], [0.68, 0.5]]],
  bottle: [[[0.3, 0.1], [0.7, 0.1], [0.7, 0.58], [0.58, 0.66], [0.58, 0.76], [0.42, 0.76], [0.42, 0.66], [0.3, 0.58], [0.3, 0.1]], [[0.38, 0.76], [0.62, 0.76], [0.62, 0.88], [0.38, 0.88], [0.38, 0.76]], [[0.36, 0.24], [0.64, 0.24], [0.64, 0.44], [0.36, 0.44], [0.36, 0.24]]],
  book: [[[0.5, 0.2], [0.3, 0.26], [0.08, 0.22], [0.08, 0.78], [0.3, 0.82], [0.5, 0.74]], [[0.5, 0.2], [0.7, 0.26], [0.92, 0.22], [0.92, 0.78], [0.7, 0.82], [0.5, 0.74]], [[0.5, 0.2], [0.5, 0.74]], [[0.16, 0.6], [0.4, 0.62]], [[0.16, 0.48], [0.4, 0.5]], [[0.6, 0.62], [0.84, 0.6]], [[0.6, 0.5], [0.84, 0.48]]],
  frame: [[[0.1, 0.1], [0.9, 0.1], [0.9, 0.9], [0.1, 0.9], [0.1, 0.1]], [[0.25, 0.25], [0.75, 0.25], [0.75, 0.75], [0.25, 0.75], [0.25, 0.25]], [[0.1, 0.1], [0.25, 0.25]], [[0.9, 0.1], [0.75, 0.25]], [[0.9, 0.9], [0.75, 0.75]], [[0.1, 0.9], [0.25, 0.75]], [[0.32, 0.32], [0.5, 0.55], [0.6, 0.42], [0.68, 0.5]]],
  cup: [[[0.2, 0.62], [0.26, 0.15], [0.66, 0.15], [0.72, 0.62], [0.2, 0.62]], skCircle(0.76, 0.42, 0.1, 0.12, 10, -Math.PI / 2, Math.PI / 2), [[0.1, 0.12], [0.84, 0.12]], [[0.36, 0.7], [0.32, 0.8], [0.38, 0.9]], [[0.52, 0.7], [0.48, 0.8], [0.54, 0.9]]],
  loaf: [[[0.08, 0.25], [0.92, 0.25]], skCircle(0.5, 0.25, 0.42, 0.45, 14, 0, Math.PI), [[0.3, 0.4], [0.38, 0.58]], [[0.48, 0.42], [0.56, 0.6]], [[0.66, 0.4], [0.72, 0.56]]],
  scissors: [skCircle(0.22, 0.32, 0.12), skCircle(0.22, 0.68, 0.12), [[0.32, 0.38], [0.92, 0.6]], [[0.32, 0.62], [0.92, 0.4]]],
  bubble: [skCircle(0.52, 0.6, 0.4, 0.28, 18, -1.2, 4.6), [[0.42, 0.33], [0.22, 0.1], [0.58, 0.33]], [[0.52, 0.72], [0.52, 0.52]], [[0.51, 0.44], [0.53, 0.44]]],
  easel: [[[0.2, 0.04], [0.5, 0.96]], [[0.8, 0.04], [0.5, 0.96]], [[0.5, 0.04], [0.5, 0.45]], [[0.24, 0.45], [0.76, 0.45], [0.76, 0.86], [0.24, 0.86], [0.24, 0.45]], [[0.3, 0.55], [0.45, 0.75], [0.55, 0.62], [0.7, 0.78]]],
  paper: [[[0.15, 0.15], [0.85, 0.15], [0.85, 0.85], [0.15, 0.85], [0.15, 0.15]], [[0.5, 0.15], [0.5, 0.85]], [[0.22, 0.72], [0.44, 0.72]], [[0.22, 0.64], [0.44, 0.64]], [[0.22, 0.5], [0.44, 0.5]], [[0.22, 0.4], [0.44, 0.4]], [[0.56, 0.72], [0.78, 0.72]], [[0.56, 0.6], [0.78, 0.6]], [[0.56, 0.45], [0.78, 0.45]]],
  brush: [[[0.08, 0.12], [0.52, 0.56]], [[0.16, 0.08], [0.58, 0.5]], [[0.52, 0.56], [0.58, 0.5]], [[0.52, 0.56], [0.86, 0.94], [0.94, 0.84], [0.58, 0.5]], [[0.7, 0.74], [0.9, 0.9]]],
  type: [[[0.18, 0.1], [0.82, 0.1], [0.82, 0.9], [0.18, 0.9], [0.18, 0.1]], [[0.32, 0.25], [0.5, 0.75], [0.68, 0.25]], [[0.39, 0.45], [0.61, 0.45]]],
  roll: [skCircle(0.5, 0.5, 0.38), skCircle(0.5, 0.5, 0.2, 0.2, 10), [[0.5, 0.88], [0.95, 0.88]]],
  star: [[[0.5, 0.92], [0.6, 0.62], [0.92, 0.62], [0.66, 0.42], [0.76, 0.1], [0.5, 0.3], [0.24, 0.1], [0.34, 0.42], [0.08, 0.62], [0.4, 0.62], [0.5, 0.92]]],
  key: [skCircle(0.24, 0.5, 0.16), [[0.4, 0.5], [0.92, 0.5]], [[0.78, 0.5], [0.78, 0.34]], [[0.88, 0.5], [0.88, 0.36]]],
  books: [[[0.1, 0.1], [0.9, 0.1], [0.9, 0.3], [0.1, 0.3], [0.1, 0.1]], [[0.16, 0.3], [0.84, 0.3], [0.84, 0.5], [0.16, 0.5]], [[0.08, 0.5], [0.76, 0.5], [0.76, 0.7], [0.08, 0.7], [0.08, 0.5]], [[0.2, 0.7], [0.88, 0.7], [0.88, 0.9], [0.2, 0.9], [0.2, 0.7]]],
  palette: [skCircle(0.5, 0.5, 0.42, 0.32, 18, 0.5, 5.9), [[0.86, 0.6], [0.66, 0.5], [0.86, 0.36]], skCircle(0.3, 0.6, 0.06, 0.06, 6), skCircle(0.42, 0.3, 0.06, 0.06, 6), skCircle(0.6, 0.66, 0.06, 0.06, 6)],
  apple: [skCircle(0.5, 0.42, 0.32, 0.3, 16), [[0.5, 0.72], [0.54, 0.9]], [[0.54, 0.84], [0.7, 0.9], [0.62, 0.78], [0.54, 0.84]]],
  fork: [skCircle(0.38, 0.5, 0.26, 0.26, 16), [[0.78, 0.12], [0.78, 0.6]], [[0.72, 0.88], [0.72, 0.62], [0.84, 0.62], [0.84, 0.88]], [[0.78, 0.88], [0.78, 0.62]]],
  truck: [[[0.06, 0.25], [0.6, 0.25], [0.6, 0.8], [0.06, 0.8], [0.06, 0.25]], [[0.6, 0.25], [0.94, 0.25], [0.94, 0.5], [0.82, 0.65], [0.6, 0.65]], skCircle(0.22, 0.22, 0.1, 0.1, 10), skCircle(0.78, 0.22, 0.1, 0.1, 10)],
};
const SK_TRADE_EMBLEM: Record<string, string> = {
  skPencilWorks: "pencil", skStationer: "pencil", skInkWorks: "bottle", skInkMerchant: "bottle", skPaperMill: "roll", skTypeFoundry: "type",
  skBindery: "book", skBookshop: "book", skEaselWorks: "easel", skStudios: "easel", skRyderDepot: "truck", skArtSupply: "brush", skSignPainter: "brush",
  skComicShop: "bubble", skFramer: "frame", skNewsagent: "paper", skGazette: "paper", skBakery: "loaf", skCafe: "cup", skDiner: "fork", skGrocer: "apple",
  skBarber: "scissors", skGallery: "star", skHotel: "key", skLibrary: "books", skArtSchool: "palette",
};
// The hanging sign over trade `fac`'s door at (x, z), the door's top at doorTop: a bracket out from
// the wall, a paper board hung on two chains across the pavement, its trade's emblem drawn on both
// faces. Nothing for a trade with none (homes, parks).
export function skEmblem(s: Batch, k: InkBatch, fac: string, x: number, z: number, y0: number, doorTop: number) {
  const e = SK_EMBLEM[SK_TRADE_EMBLEM[fac] ?? ""];
  if (!e) return;
  const y = Math.max(doorTop + 0.7, y0 + 3.1), bx = x - 1.0, out = 1.25, B = 0.75;
  k.poly([[bx, y, z], [bx, y, z - out], [bx, y + 0.1, z - out - 0.12], [bx, y + 0.18, z - out]], false, 0.03);
  k.seg(bx, y - 0.25, z, bx, y, z - 0.45);
  const top = y - 0.12, z0 = z - 0.35, z1 = z0 - B;
  s.box(bx, top - B / 2, (z0 + z1) / 2, 0.05, B, B, SK_PAPER);
  for (const zz of [z0 - 0.05, z1 + 0.05]) k.seg(bx, y, zz, bx, top, zz);
  for (const fx of [bx - 0.035, bx + 0.035]) {
    k.poly([[fx, top, z0], [fx, top, z1], [fx, top - B, z1], [fx, top - B, z0]], true, 0.02);
    for (const line of e) k.poly(line.map(([u, v]) => [fx, top - B + 0.08 + v * (B - 0.16), z0 - 0.08 - u * (B - 0.16)]));
  }
}
