// What the scene keeps as code of src_world/designs/themes/popup-printed.ts, which says what it draws:
// what is drawn most often, what other modules use, and what the design tables have no form for.
import type { KgFace, KgV3 } from "./popup-collage.ts";
import { kgAt } from "./popup-collage.ts";
import type { PpPaint } from "./popup-print.ts";
import { ppLitTile, ppTile } from "./popup-print.ts";
import type { Batch } from "../geom.ts";
import { BATCH } from "../geom.ts";

// ---- Tiles -----------------------------------------------------------------------------------------
const PTC_BROWN = "rgba(122,82,48,0.98)", PTC_BLUE = "rgba(47,79,134,0.98)", PTC_CREAM = "rgba(246,234,208,0.98)";
// (Colours are kept just short of opaque, since PpPaint gives an opaque piece the drop shadow of glued paper.)
const ptWindowTile = (p: PpPaint, ink: string) => {
  p.rect(0, 0, 128, 11, ink); p.rect(0, 11, 11, 104, ink); p.rect(117, 11, 11, 104, ink); p.rect(0, 114, 128, 14, ink);
  p.rect(59, 11, 10, 103, PTC_CREAM); p.rect(11, 42, 106, 7, PTC_CREAM); p.rect(11, 77, 106, 7, PTC_CREAM);
};
const ptBrickTile = (p: PpPaint, ink: string) => {
  // (Three courses, the lowest the longest, as an engraver hints at a wall.)
  for (const [y, x0, n] of [[8, 34, 2], [46, 17, 3], [84, 0, 4]]) for (let k = 0; k < n; k++) {
    const x = x0 + k * 34 - (k === 3 ? 8 : 0), w = 26;
    p.rect(x, y, w, 7, ink); p.rect(x, y + 25, w, 7, ink); p.rect(x, y, 6, 31, ink); p.rect(x + w - 6, y, 6, 31, ink);
  }
};
export const PT_T_WIN_BROWN = ppLitTile("pt window brown", (p) => ptWindowTile(p, PTC_BROWN));
export const PT_T_WIN_BLUE = ppLitTile("pt window blue", (p) => ptWindowTile(p, PTC_BLUE));
// A shop window: three panes by two over a panelled foot.
export const PT_T_SHOP = ppLitTile("pt shop window", (p) => {
  p.rect(0, 0, 128, 14, PTC_BLUE); p.rect(0, 14, 8, 92, PTC_BLUE); p.rect(120, 14, 8, 92, PTC_BLUE); p.rect(0, 102, 128, 26, PTC_BLUE);
  for (const x of [42, 80]) p.rect(x, 14, 6, 88, PTC_CREAM);
  p.rect(8, 50, 112, 7, PTC_CREAM); p.rect(10, 112, 108, 4, PTC_CREAM);
});
// A cream cottage's window: a square hole in a plain card frame.
export const PT_T_WIN_CARD = ppLitTile("pt window card", (p) => { const c = "rgba(140,124,102,0.98)"; p.rect(0, 0, 128, 18, c); p.rect(0, 110, 128, 18, c); p.rect(0, 18, 18, 92, c); p.rect(110, 18, 18, 92, c); });
export const PT_T_BRICK_BROWN = ppTile("pt brick brown", (p) => ptBrickTile(p, PTC_BROWN));
export const PT_T_BRICK_BLUE = ppTile("pt brick blue", (p) => ptBrickTile(p, PTC_BLUE));
// A door: six ruled panels and a round knob, over the door's own colour.
export const PT_T_DOOR = ppTile("pt door", (p) => {
  for (const [y, h] of [[10, 22], [40, 36], [84, 34]]) for (const x of [16, 70]) {
    p.rect(x, y, 42, 4, PTC_CREAM); p.rect(x, y + h - 3, 42, 4, PTC_CREAM); p.rect(x, y, 5, h, PTC_CREAM); p.rect(x + 37, y, 5, h, PTC_CREAM);
  }
  p.disc(64, 78, 7, PTC_CREAM);
});
// The trades' engravings, four to a tile in cells of 64 pixels: solid blue shapes with a cream line or two.
const ptOval = (cx: number, cy: number, rx: number, ry: number) => Array.from({ length: 16 }, (_, i) => [cx + rx * Math.cos(i * Math.PI / 8), cy + ry * Math.sin(i * Math.PI / 8)]);
export const PT_T_TRADES = [ppTile("pt trades 1", (p) => {
  // A boot.
  p.poly([[14, 6], [38, 6], [37, 32], [56, 40], [59, 52], [12, 52]], PTC_BLUE); p.rect(12, 54, 14, 6, PTC_BLUE); p.rect(34, 54, 25, 5, PTC_BLUE); p.rect(14, 13, 24, 4, PTC_CREAM);
  // A key, standing.
  p.disc(96, 17, 14, PTC_BLUE); p.disc(96, 17, 6, PTC_CREAM); p.rect(92, 28, 8, 32, PTC_BLUE); p.rect(98, 42, 14, 6, PTC_BLUE); p.rect(98, 52, 11, 6, PTC_BLUE);
  // A teapot.
  p.poly(ptOval(32, 100, 18, 16), PTC_BLUE); p.poly([[46, 98], [60, 84], [63, 88], [50, 110]], PTC_BLUE); p.rect(22, 80, 20, 4, PTC_BLUE); p.disc(32, 76, 4, PTC_BLUE); p.rect(20, 115, 24, 5, PTC_BLUE);
  p.rect(4, 90, 13, 5, PTC_BLUE); p.rect(4, 90, 5, 20, PTC_BLUE); p.rect(4, 106, 13, 5, PTC_BLUE);
  // An open book.
  p.poly([[68, 80], [95, 86], [95, 118], [68, 112]], PTC_BLUE); p.poly([[124, 80], [97, 86], [97, 118], [124, 112]], PTC_BLUE);
  for (const y of [92, 101]) { p.poly([[73, y - 1], [90, y + 3], [90, y + 6], [73, y + 2]], PTC_CREAM); p.poly([[119, y - 1], [102, y + 3], [102, y + 6], [119, y + 2]], PTC_CREAM); }
}), ppTile("pt trades 2", (p) => {
  // A fish.
  p.poly(ptOval(26, 32, 21, 12), PTC_BLUE); p.poly([[42, 32], [60, 18], [55, 32], [60, 46]], PTC_BLUE); p.disc(14, 29, 3, PTC_CREAM); p.rect(23, 23, 3, 18, PTC_CREAM);
  // Scissors, open.
  p.poly([[80, 5], [87, 5], [108, 42], [101, 46]], PTC_BLUE); p.poly([[112, 5], [105, 5], [84, 42], [91, 46]], PTC_BLUE);
  for (const x of [82, 110]) { p.disc(x, 50, 10, PTC_BLUE); p.disc(x, 50, 4, PTC_CREAM); }
  // A top hat.
  p.rect(16, 74, 32, 40, PTC_BLUE); p.rect(5, 112, 54, 7, PTC_BLUE); p.rect(16, 100, 32, 5, PTC_CREAM);
  // A candle in its stick.
  p.rect(89, 86, 14, 26, PTC_BLUE); p.poly([[96, 66], [102, 77], [96, 84], [90, 77]], PTC_BLUE); p.rect(76, 113, 40, 7, PTC_BLUE); p.rect(112, 101, 5, 14, PTC_BLUE);
})];
// A wall's creases: soft bent lines, each with a paler one beside it where the card is raised.
export const PT_T_CREASE = ppTile("pt creases", (p) => {
  for (const [ax, ay, bx, by, cx, cy] of [[0, 47, 60, 54, 128, 42], [37, 0, 31, 60, 42, 128], [128, 96, 88, 84, 42, 97]]) for (const [o, col] of [[0, "rgba(120,100,70,0.30)"], [2.5, "rgba(255,255,250,0.55)"]] as const)
    p.poly([[ax + o, ay + o], [bx + o, by + o], [cx + o, cy + o], [cx + o + 2, cy + o + 2.4], [bx + o + 2, by + o + 2.4], [ax + o + 2, ay + o + 2.4]], col);
});

// ---- The printed parts -------------------------------------------------------------------------------
// A print w x h with its middle at (cu, cv) on face F, `d` proud of it: tile `tile` over `col`, or with `cell`
// (0 to 3) that quarter of the tile, turned `ang`. It casts no shadow, as a pane does not (kgPane).
export function ptPrint(b: Batch, F: KgFace, d: number, cu: number, cv: number, w: number, h: number, tile: number, col: number, cell = -1, ang = 0) {
  if (BATCH.dry) return;
  const o = kgAt(F, d), n0 = b.mark(), c = Math.cos(ang), s = Math.sin(ang), part = cell < 0 ? 1 : 0.5;
  const P = (u: number, v: number): KgV3 => { const x = cu + c * u - s * v; return [o[0] + F.U[0] * x, o[1] + cv + s * u + c * v, o[2] + F.U[2] * x]; };
  b.quad(P(-w / 2, -h / 2), P(w / 2, -h / 2), P(w / 2, h / 2), P(-w / 2, h / 2), col, tile, part, part);
  const aux = b.view().aux;
  if (cell >= 0 && aux) for (let i = n0 * 3; i < b.vertexCount * 3; i += 3) { aux[i] += (cell % 2) / 2; aux[i + 1] += cell < 2 ? 0.5 : 0; }
  b.unshaded(n0);
}
